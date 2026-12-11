import { Link, linkOptions, useRouteContext } from "@tanstack/react-router";
import {
    BookOpenCheckIcon,
    BuildingIcon,
    GraduationCapIcon,
    PersonStandingIcon,
    Settings2Icon,
} from "lucide-react";
import type * as React from "react";
import {
    Sidebar,
    SidebarContent,
    SidebarFooter,
    SidebarGroup,
    SidebarGroupContent,
    SidebarHeader,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
    useSidebar,
} from "#/components/ui/sidebar";
import { authClient } from "#/lib/auth-client";
import { useDashboardNavigation } from "#/lib/dashboard-navigation";
import type { roles } from "#/lib/permissions";
import { NavUser } from "./nav-user";

const navigation = [
    {
        section: "organizations",
        label: "Organizations",
        icon: BuildingIcon,
        link: linkOptions({ to: "/dashboard/organizations" }),
    },
    {
        section: "rosters",
        label: "Rosters",
        icon: PersonStandingIcon,
        link: linkOptions({ to: "/dashboard/rosters" }),
    },
    {
        section: "autograding",
        label: "Autograding",
        icon: BookOpenCheckIcon,
        link: linkOptions({ to: "/dashboard/autograding" }),
    },
    {
        section: "settings",
        label: "Settings",
        icon: Settings2Icon,
        link: linkOptions({ to: "/dashboard/settings" }),
    },
];

/** The app mark, shared by the desktop rail, the mobile menu and the navbar. */
export function AppLogo() {
    return (
        <div className="flex aspect-square size-8 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground">
            <GraduationCapIcon className="size-4" />
        </div>
    );
}

/**
 * The dashboard navigation. `children` are the section panels
 * (organizations, classes, rosters): beside the icon rail on desktop,
 * stacked under the page links in the mobile menu.
 */
export function AppSidebar({
    children,
    ...props
}: React.ComponentProps<typeof Sidebar>) {
    const { section } = useDashboardNavigation();
    const { isMobile, setOpenMobile } = useSidebar();
    const { session } = useRouteContext({ from: "/_authenticated" });
    const canManageSettings = authClient.admin.checkRolePermission({
        role: (session.user.role ?? "user") as keyof typeof roles,
        permissions: { siteAccess: ["admin"] },
    });
    const visibleNavigation = navigation.filter(
        (item) => item.section !== "settings" || canManageSettings,
    );

    const pageLinks = (
        <SidebarMenu>
            {visibleNavigation.map((item) => (
                <SidebarMenuItem key={item.section}>
                    <SidebarMenuButton
                        tooltip={{ children: item.label, hidden: isMobile }}
                        isActive={section === item.section}
                        render={
                            <Link
                                {...item.link}
                                aria-label={item.label}
                                aria-current={
                                    section === item.section
                                        ? "page"
                                        : undefined
                                }
                            />
                        }
                        onClick={() => {
                            // Sections without panels have nothing left to pick.
                            if (
                                item.section === "settings" ||
                                item.section === "autograding"
                            )
                                setOpenMobile(false);
                        }}
                        className="px-2.5 md:px-2"
                    >
                        <item.icon />
                        <span>{item.label}</span>
                    </SidebarMenuButton>
                </SidebarMenuItem>
            ))}
        </SidebarMenu>
    );

    if (isMobile) {
        return (
            <Sidebar {...props}>
                <SidebarHeader className="border-b">
                    <Link
                        to="/dashboard"
                        onClick={() => setOpenMobile(false)}
                        className="flex items-center gap-2 p-1 text-sm font-semibold"
                    >
                        <AppLogo />
                        Athene
                    </Link>
                </SidebarHeader>
                <SidebarContent>
                    <SidebarGroup>
                        <SidebarGroupContent>{pageLinks}</SidebarGroupContent>
                    </SidebarGroup>
                    {children}
                </SidebarContent>
                <SidebarFooter className="border-t">
                    <NavUser />
                </SidebarFooter>
            </Sidebar>
        );
    }

    return (
        <Sidebar collapsible="icon" className="overflow-hidden" {...props}>
            <div className="flex h-full min-w-0 overflow-x-hidden">
                <Sidebar
                    collapsible="none"
                    className="w-[calc(var(--sidebar-width-icon)+1px)]! shrink-0 border-r"
                >
                    <SidebarHeader>
                        <SidebarMenu>
                            <SidebarMenuItem>
                                <SidebarMenuButton
                                    size="lg"
                                    className="md:h-8 md:p-0"
                                    render={
                                        <Link
                                            to="/dashboard"
                                            aria-label="Dashboard"
                                        />
                                    }
                                >
                                    <AppLogo />
                                </SidebarMenuButton>
                            </SidebarMenuItem>
                        </SidebarMenu>
                    </SidebarHeader>
                    <SidebarContent>
                        <SidebarGroup>
                            <SidebarGroupContent className="px-1.5 md:px-0">
                                {pageLinks}
                            </SidebarGroupContent>
                        </SidebarGroup>
                    </SidebarContent>
                    <SidebarFooter>
                        <NavUser />
                    </SidebarFooter>
                </Sidebar>
                {children}
            </div>
        </Sidebar>
    );
}
