import cartOperation, { options as cartOptions } from "./b4_cart.js";
import { SharedArray } from "k6/data";

export const options = cartOptions;
// Prepared outside the measured window so login cost does not dominate B4-D.
const tokens = new SharedArray("cart-users", () => JSON.parse(open(__ENV.TOKEN_FILE)));
if (tokens.length !== 100) throw new Error("B4-D requires 100 customer tokens");

export default function () {
  cartOperation({ tokens });
}
