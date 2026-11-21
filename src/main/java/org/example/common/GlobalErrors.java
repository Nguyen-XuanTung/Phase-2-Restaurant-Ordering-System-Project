package org.example.common;

import jakarta.persistence.LockTimeoutException;
import jakarta.persistence.OptimisticLockException;
import jakarta.persistence.PessimisticLockException;
import jakarta.servlet.http.HttpServletRequest;
import org.example.platform.observability.CorrelationIdFilter;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.slf4j.MDC;
import org.springframework.core.NestedExceptionUtils;
import org.springframework.dao.ConcurrencyFailureException;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.dao.OptimisticLockingFailureException;
import org.springframework.dao.PessimisticLockingFailureException;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.transaction.TransactionSystemException;
import org.springframework.web.HttpMediaTypeNotSupportedException;
import org.springframework.web.HttpRequestMethodNotSupportedException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.servlet.resource.NoResourceFoundException;

import java.sql.SQLException;
import java.util.Collections;
import java.util.IdentityHashMap;
import java.util.Set;

@RestControllerAdvice
public class GlobalErrors {
    private static final Logger log = LoggerFactory.getLogger(GlobalErrors.class);
    private static final int MYSQL_LOCK_WAIT_TIMEOUT = 1205;
    private static final int MYSQL_DEADLOCK = 1213;

    @ExceptionHandler(BusinessException.class)
    ResponseEntity<ApiError> business(BusinessException e, HttpServletRequest r) {
        int status = switch (e.type()) {
            case INVALID -> 400;
            case FORBIDDEN -> 403;
            case NOT_FOUND -> 404;
            case CONFLICT -> 409;
            case PRECONDITION_REQUIRED -> 428;
        };
        return error(r, status, e.code(), e.getMessage());
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    ResponseEntity<ApiError> invalid(MethodArgumentNotValidException e, HttpServletRequest r) {
        var fields = e.getBindingResult().getFieldErrors().stream()
                .map(f -> new ApiError.FieldError(f.getField(), f.getDefaultMessage())).toList();
        return ResponseEntity.status(400).cacheControl(CacheControl.noStore())
                .body(new ApiError(400, "VALIDATION_ERROR", "Dữ liệu đầu vào không hợp lệ.", r.getRequestURI(), fields));
    }

    @ExceptionHandler({HttpMessageNotReadableException.class, MethodArgumentTypeMismatchException.class,
            MissingServletRequestParameterException.class})
    ResponseEntity<ApiError> badRequest(HttpServletRequest r) {
        return error(r, 400, "VALIDATION_ERROR", "JSON hoặc tham số không hợp lệ.");
    }

    @ExceptionHandler(NoResourceFoundException.class)
    ResponseEntity<ApiError> notFound(HttpServletRequest r) {
        return error(r, 404, "NOT_FOUND", "Không tìm thấy tài nguyên.");
    }

    @ExceptionHandler(HttpRequestMethodNotSupportedException.class)
    ResponseEntity<ApiError> method(HttpServletRequest r) {
        return error(r, 405, "METHOD_NOT_ALLOWED", "Method không được hỗ trợ.");
    }

    @ExceptionHandler(DataIntegrityViolationException.class)
    ResponseEntity<ApiError> integrity(DataIntegrityViolationException e, HttpServletRequest r) {
        Throwable root = NestedExceptionUtils.getMostSpecificCause(e);
        Integer sqlCode = root instanceof SQLException sqlEx ? sqlEx.getErrorCode() : null;
        log.warn("Vi phạm ràng buộc dữ liệu [correlationId={}] tại {}: cause={}, sqlErrorCode={}",
                correlationId(), r.getRequestURI(), root.getClass().getSimpleName(), sqlCode);
        return error(r, 409, "CONFLICT", "Dữ liệu trùng hoặc vi phạm ràng buộc.");
    }

    @ExceptionHandler(OptimisticLockingFailureException.class)
    ResponseEntity<ApiError> optimisticConflict(OptimisticLockingFailureException e, HttpServletRequest r) {
        Throwable root = NestedExceptionUtils.getMostSpecificCause(e);
        log.warn("Xung đột phiên bản lạc quan [correlationId={}] tại {}: cause={}",
                correlationId(), r.getRequestURI(), root.getClass().getSimpleName());
        return optimisticConflictResponse(r);
    }

    // Deadlock hoặc hết thời gian chờ khóa của InnoDB: transaction đã rollback, client gửi lại được.
    @ExceptionHandler(PessimisticLockingFailureException.class)
    ResponseEntity<ApiError> lockConflict(PessimisticLockingFailureException e, HttpServletRequest r) {
        Throwable root = NestedExceptionUtils.getMostSpecificCause(e);
        log.warn("Tranh chấp khóa [correlationId={}] tại {}: cause={}",
                correlationId(), r.getRequestURI(), root.getClass().getSimpleName());
        return concurrentUpdateResponse(r);
    }

    @ExceptionHandler(ConcurrencyFailureException.class)
    ResponseEntity<ApiError> concurrencyConflict(ConcurrencyFailureException e, HttpServletRequest r) {
        Throwable root = NestedExceptionUtils.getMostSpecificCause(e);
        log.warn("Xung đột đồng thời [correlationId={}] tại {}: cause={}",
                correlationId(), r.getRequestURI(), root.getClass().getSimpleName());
        return concurrentUpdateResponse(r);
    }

    @ExceptionHandler(TransactionSystemException.class)
    ResponseEntity<ApiError> transactionError(TransactionSystemException e, HttpServletRequest r) {
        ConflictCause conflict = findConcurrencyCause(e);
        if (conflict != null) {
            log.warn("Xung đột đồng thời khi commit giao dịch [correlationId={}] tại {}: cause={}, sqlErrorCode={}",
                    correlationId(), r.getRequestURI(), conflict.causeClass(), conflict.sqlErrorCode());
            return conflict.optimistic() ? optimisticConflictResponse(r) : concurrentUpdateResponse(r);
        }
        log.error("Lỗi giao dịch không thể phục hồi [correlationId={}] tại {}",
                correlationId(), r.getRequestURI(), e);
        return error(r, 500, "INTERNAL_ERROR", "Đã xảy ra lỗi hệ thống.");
    }

    @ExceptionHandler(HttpMediaTypeNotSupportedException.class)
    ResponseEntity<ApiError> media(HttpServletRequest r) {
        return error(r, 415, "UNSUPPORTED_MEDIA_TYPE", "Chỉ hỗ trợ application/json.");
    }

    @ExceptionHandler(Exception.class)
    ResponseEntity<ApiError> internal(Exception e, HttpServletRequest r) {
        log.error("Lỗi không xử lý [correlationId={}] tại {}", correlationId(), r.getRequestURI(), e);
        return error(r, 500, "INTERNAL_ERROR", "Đã xảy ra lỗi hệ thống.");
    }

    private static ResponseEntity<ApiError> optimisticConflictResponse(HttpServletRequest r) {
        return error(r, 409, "CONCURRENCY_CONFLICT",
                "Dữ liệu đã được cập nhật bởi giao dịch khác, vui lòng tải lại và thử lại.");
    }

    private static ResponseEntity<ApiError> concurrentUpdateResponse(HttpServletRequest r) {
        return error(r, 409, "CONCURRENT_UPDATE",
                "Dữ liệu đang được cập nhật đồng thời, vui lòng thử lại.");
    }

    private static String correlationId() {
        String id = MDC.get(CorrelationIdFilter.MDC_KEY);
        return id != null ? id : "-";
    }

    private record ConflictCause(boolean optimistic, String causeClass, Integer sqlErrorCode) {}

    private static ConflictCause findConcurrencyCause(Throwable root) {
        Set<Throwable> visited = Collections.newSetFromMap(new IdentityHashMap<>());
        for (Throwable curr = root; curr != null && visited.add(curr); curr = curr.getCause()) {
            ConflictCause direct = classifyThrowable(curr);
            if (direct != null) {
                return direct;
            }
        }
        Throwable specific = NestedExceptionUtils.getMostSpecificCause(root);
        return classifyThrowable(specific);
    }

    private static ConflictCause classifyThrowable(Throwable t) {
        if (t instanceof OptimisticLockingFailureException || t instanceof OptimisticLockException) {
            return new ConflictCause(true, t.getClass().getSimpleName(), null);
        }
        if (t instanceof ConcurrencyFailureException
                || t instanceof PessimisticLockException
                || t instanceof LockTimeoutException) {
            return new ConflictCause(false, t.getClass().getSimpleName(), null);
        }
        if (t instanceof SQLException sqlEx) {
            int code = sqlEx.getErrorCode();
            if (code == MYSQL_DEADLOCK || code == MYSQL_LOCK_WAIT_TIMEOUT) {
                return new ConflictCause(false, sqlEx.getClass().getSimpleName(), code);
            }
        }
        return null;
    }

    public static ResponseEntity<ApiError> error(HttpServletRequest r, int status, String code, String message) {
        return ResponseEntity.status(status).cacheControl(CacheControl.noStore())
                .body(new ApiError(status, code, message, r.getRequestURI()));
    }
}
