import { Hono } from "hono";
import { signin } from "./signin";
import { signup } from "./signup";
import { validate } from "./validate";
import { logout } from "./logout";

const authRoutes = new Hono();

authRoutes.route("/signin", signin);
authRoutes.route("/signup", signup);
authRoutes.route("/validate", validate);
authRoutes.route("/logout", logout);

export { authRoutes };
