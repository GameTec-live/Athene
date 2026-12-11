import { createFileRoute } from "@tanstack/react-router";
import { eq } from "drizzle-orm";
import { db } from "#/db/index.ts";
import { assignment, assignmentMember, autograde } from "#/db/schema";
import { forgejoActionsOidcMiddleware } from "#/lib/forgejo/oidc.middleware.server";

const MAX_REPOSITORY_ID = 2_147_483_647;

export const Route = createFileRoute("/api/autograding/config/$reposetoryId")({
    server: {
        middleware: [forgejoActionsOidcMiddleware],
        handlers: {
            GET: async ({ params, context }) => {
                const repositoryIdString = params.reposetoryId;
                const repositoryId = Number(repositoryIdString);
                if (
                    !/^\d+$/.test(repositoryIdString) ||
                    !Number.isSafeInteger(repositoryId) ||
                    repositoryId <= 0 ||
                    repositoryId > MAX_REPOSITORY_ID
                ) {
                    return Response.json(
                        { error: "id format error" },
                        { status: 400 },
                    );
                }
                if (repositoryId !== context.forgejoRepositoryId) {
                    return Response.json(
                        { error: "Repository not authorized" },
                        { status: 403 },
                    );
                }
                const config = await db
                    .select({ field1: autograde.config })
                    .from(assignmentMember)
                    .where(eq(assignmentMember.repositoryId, repositoryId))
                    .leftJoin(
                        assignment,
                        eq(assignmentMember.assignmentId, assignment.id),
                    )
                    .leftJoin(
                        autograde,
                        eq(assignment.autogradeId, autograde.id),
                    );

                return new Response(JSON.stringify(config), {
                    headers: { "Content-Type": "application/json" },
                });
            },
        },
    },
});
