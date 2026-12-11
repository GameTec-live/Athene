import { createServerFn } from "@tanstack/react-start";
import { getRequestHeaders } from "@tanstack/react-start/server";
import { auth } from "./auth";
import { adminMiddleware } from "./auth.functions";

// Lists every Athene account for the admin user management page.
// Mutations go through `authClient.admin.*`, which enforces the same permissions.
export const getUsers = createServerFn({ method: "GET" })
    .middleware([adminMiddleware])
    .handler(async () => {
        const { users } = await auth.api.listUsers({
            headers: getRequestHeaders(),
            query: { sortBy: "name", sortDirection: "asc" },
        });
        return users;
    });
