import { createFileRoute, useRouter } from "@tanstack/react-router";
import { Button } from "#/components/ui/button";
import { UserManagement } from "#/components/users/user-management";
import { getUsers } from "#/lib/users.functions";

export const Route = createFileRoute(
    "/_authenticated/dashboard/_admin/settings/users",
)({
    loader: () => getUsers(),
    pendingComponent: () => (
        <p role="status" className="text-sm text-muted-foreground">
            Loading users…
        </p>
    ),
    errorComponent: UsersError,
    component: RouteComponent,
});

function UsersError() {
    const router = useRouter();
    return (
        <div role="alert" className="space-y-3">
            <p className="text-sm">Unable to load users.</p>
            <Button variant="outline" onClick={() => router.invalidate()}>
                Retry
            </Button>
        </div>
    );
}

function RouteComponent() {
    const users = Route.useLoaderData();
    const { session } = Route.useRouteContext();
    return <UserManagement users={users} currentUserId={session.user.id} />;
}
