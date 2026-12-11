import { drizzleAdapter } from "@better-auth/drizzle-adapter/relations-v2";
import { betterAuth } from "better-auth";
import { admin, genericOAuth } from "better-auth/plugins";
import { tanstackStartCookies } from "better-auth/tanstack-start";
import { db } from "#/db";
import * as schema from "#/db/schema";
import { env } from "#/env";
import { ac, roles } from "./permissions";

export const auth = betterAuth({
    database: drizzleAdapter(db, {
        provider: "pg",
        schema,
    }),
    databaseHooks: {
        user: {
            create: {
                // Bootstrap: the first account to sign up becomes admin, so a fresh
                // install can be managed without touching the database. Runs after
                // the admin plugin's hook, so this role wins over its default.
                async before() {
                    const existing = await db.query.user.findFirst({
                        columns: { id: true },
                    });
                    if (!existing) return { data: { role: "admin" } };
                },
            },
        },
    },
    plugins: [
        admin({
            ac,
            roles,
        }),
        genericOAuth({
            config: [
                {
                    providerId: "forgejo",
                    clientId: env.FORGEJO_CLIENT_ID,
                    clientSecret: env.FORGEJO_CLIENT_SECRET,
                    discoveryUrl: env.FORGEJO_DISCOVERY_URL,
                    scopes: [
                        "openid",
                        "profile",
                        "email",
                        "groups",
                        "read:organization",
                        "read:repository",
                    ],
                    overrideUserInfo: true,
                },
            ],
        }),
        tanstackStartCookies(),
    ],
});
