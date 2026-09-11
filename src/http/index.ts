import z from "zod";
import { Elysia } from "elysia";
import { cors } from "@elysiajs/cors";
import { openapi } from "@elysiajs/openapi";
import { authController } from "@/http/controllers/auth.controller";
import { profileController } from "@/http/controllers/profile.controller";
import { postController } from "@/http/controllers/post.controller";
import { currentUserController } from "@/http/controllers/current-user.controller";
import { currentProfileController } from "@/http/controllers/current-profile.controller";
import { feedController } from "@/http/controllers/feed.controller";
import { notificationController } from "@/http/controllers/notification.controller";

export const app = new Elysia()
    .use(cors({
        origin: ["*"],
        credentials: true,
        methods: ["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
        allowedHeaders: ["Content-Type", "Authorization"]
    }))
    .use(openapi({
        mapJsonSchema: {
            zod: z.toJSONSchema
        },
        documentation: {
            components: {
                securitySchemes: {
                    BearerAuth: {
                        type: "http",
                        scheme: "bearer",
                        bearerFormat: "JWT"
                    }
                }
            },
            security: [{ BearerAuth: [] }]
        }
    }))
    .use(authController())
    .use(currentUserController())
    .use(currentProfileController())
    .use(profileController())
    .use(postController())
    .use(feedController())
    .use(notificationController());
