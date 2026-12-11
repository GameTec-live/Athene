import { Link } from "@tanstack/react-router";
import { MenuIcon } from "lucide-react";
import { Button } from "#/components/ui/button";
import { useSidebar } from "#/components/ui/sidebar";
import { AppLogo } from "./app-sidebar";

/** Top bar shown below the `md` breakpoint; the hamburger opens the sidebar as a sheet. */
export function MobileNavbar() {
    const { setOpenMobile } = useSidebar();

    return (
        <header className="sticky top-0 z-10 flex h-12 shrink-0 items-center gap-2 border-b bg-background px-2 md:hidden">
            <Button
                variant="ghost"
                size="icon"
                aria-label="Open navigation"
                onClick={() => setOpenMobile(true)}
            >
                <MenuIcon />
            </Button>
            <Link
                to="/dashboard"
                className="flex items-center gap-2 text-sm font-semibold"
            >
                <AppLogo />
                Athene
            </Link>
        </header>
    );
}
