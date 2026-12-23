import { Elysia } from "elysia";
import { GetAuthInfoHandler } from "@/app/handlers/auth/get-auth-info.handler";
import { jwtMiddleware } from "./jwt.middleware";

const getDefaultProps = () => ({
    handlers: { getAuthInfo: GetAuthInfoHandler.default }
})

type AuthMiddlewareOptions = {
    handlers: ReturnType<typeof getDefaultProps>["handlers"];
    optional?: boolean;
};

export function buildAuthMiddleware(
    { handlers, optional = false }: AuthMiddlewareOptions = { ...getDefaultProps(), optional: false }
) {
    return (app: Elysia) => app
        .use(jwtMiddleware)
        .derive(async ({ headers }) => {
            const token = headers.authorization?.replace('Bearer ', '');
            return { token };
        })
        .onBeforeHandle(async ({ token, status }) => {
            if ((!token || token === 'null') && !optional)
                return status(401, { message: "No token provided" });
        })
        .derive(async ({ jwt, token, status }) => {
            if (!token || token === 'null') {
                return { user: undefined, profile: undefined };
            }

            const payload = await jwt.verify(token);
            if (!payload)
                return status(401, { message: "Invalid token" });

            return await handlers.getAuthInfo.handle(payload);
        })
}

export const authMiddleware = (app: Elysia) => buildAuthMiddleware()(app);
export const optionalAuthMiddleware = (app: Elysia) => buildAuthMiddleware({
    ...getDefaultProps(),
    optional: true
})(app);