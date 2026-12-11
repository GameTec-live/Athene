import { createFileRoute, Link } from "@tanstack/react-router";
import { Button } from "#/components/ui/button";
import { Card, CardContent } from "#/components/ui/card";

export const Route = createFileRoute(
    "/_authenticated/dashboard/_admin/settings/",
)({
    component: SettingsPage,
});

const sections = [
    { title: "Users", to: "/dashboard/settings/users" },
    { title: "Quotas", to: "/dashboard/settings/quotas" },
] as const;

function SettingsPage() {
    return (
        <>
            <div className="flex items-center gap-2">
                <h1 className="text-2xl font-semibold">Settings</h1>
            </div>
            {sections.map(({ title, to }) => (
                <Card key={to}>
                    <CardContent className="flex items-center justify-between gap-4">
                        <h2 className="text-sm font-medium">{title}</h2>
                        <Button
                            nativeButton={false}
                            render={<Link to={to} />}
                            aria-label={`Open ${title}`}
                        >
                            Open
                        </Button>
                    </CardContent>
                </Card>
            ))}
        </>
    );
}
