import { useMatchRoute } from "@tanstack/react-router";
import { useSidebar } from "#/components/ui/sidebar";
import { useDashboardNavigation } from "#/lib/dashboard-navigation";
import { ClassesSidebar } from "./class/classes-sidebar";
import { OrganizationsSidebar } from "./organization/organizations-sidebar";
import { RostersSidebar } from "./rosters-sidebar";

export function DashboardSidebars() {
    const { section, orgSlug, classId, rosterId } = useDashboardNavigation();
    const { isMobile } = useSidebar();
    const matchRoute = useMatchRoute();

    if (section === "organizations") {
        // The mobile organization select shows a pick before its route loads;
        // hide the previous organization's classes until it does.
        const loadingOrg = matchRoute({
            to: "/dashboard/organizations/$orgSlug",
            fuzzy: true,
            pending: true,
            includeSearch: false,
        });
        const switchingOrg =
            isMobile && loadingOrg && loadingOrg.orgSlug !== orgSlug;

        return (
            <>
                <OrganizationsSidebar orgSlug={orgSlug} />
                {orgSlug && !switchingOrg && (
                    <ClassesSidebar
                        key={orgSlug}
                        orgSlug={orgSlug}
                        classId={classId}
                    />
                )}
            </>
        );
    }

    if (section === "rosters") {
        return <RostersSidebar rosterId={rosterId} />;
    }

    return null;
}
