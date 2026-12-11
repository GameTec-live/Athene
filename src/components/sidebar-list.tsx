import { Link, type LinkProps, useNavigate } from "@tanstack/react-router";
import { PencilIcon, PlusIcon } from "lucide-react";
import { type ReactNode, useState } from "react";
import {
    Combobox,
    ComboboxContent,
    ComboboxEmpty,
    ComboboxInput,
    ComboboxItem,
    ComboboxList,
} from "#/components/ui/combobox";
import { Empty, EmptyHeader, EmptyTitle } from "#/components/ui/empty";
import {
    Sidebar,
    SidebarContent,
    SidebarGroup,
    SidebarGroupContent,
    SidebarGroupLabel,
    SidebarHeader,
    SidebarInput,
    useSidebar,
} from "#/components/ui/sidebar";
import { Button } from "./ui/button";

export type SidebarEntry = {
    id: string;
    name: string;
    description?: string;
    icon?: ReactNode;
    link: LinkProps;
};

type SidebarListProps = {
    title: string;
    items: SidebarEntry[];
    selectedId?: string;
    /** Close the mobile menu after picking an item (the last level of a flow). */
    closeOnSelect?: boolean;
    emptyMessage?: string;
    search?: string;
    onSearchChange?: (search: string) => void;
    onCreateNew: () => void;
    onEdit?: (item: SidebarEntry) => void;
};

/**
 * A navigable list of entries with search, create and edit actions.
 * Renders as a sidebar panel on desktop and as a searchable select inside
 * the mobile menu, so callers only describe the data once.
 */
export function SidebarList(props: SidebarListProps) {
    const { isMobile } = useSidebar();
    return isMobile ? (
        <SidebarSelect {...props} />
    ) : (
        <SidebarPanel {...props} />
    );
}

function SidebarPanel({
    title,
    items,
    selectedId,
    emptyMessage = "No items yet.",
    search: searchProp,
    onSearchChange,
    onCreateNew,
    onEdit,
}: SidebarListProps) {
    const [internalSearch, setInternalSearch] = useState("");
    const search = searchProp ?? internalSearch;
    const query = search.trim().toLowerCase();
    const filteredItems = items.filter((item) =>
        `${item.name} ${item.description ?? ""}`.toLowerCase().includes(query),
    );

    return (
        <Sidebar
            collapsible="none"
            aria-label={title}
            className="w-(--dashboard-panel-width)! shrink-0 border-r group-data-[collapsible=icon]:hidden"
        >
            <SidebarHeader className="gap-3.5 border-b p-4">
                <div className="flex items-center justify-between gap-3">
                    <h2 className="text-sm font-semibold">{title}</h2>

                    <Button
                        variant="outline"
                        size="icon"
                        aria-label={`Create new ${title.toLowerCase()}`}
                        onClick={onCreateNew}
                    >
                        <PlusIcon />
                    </Button>
                </div>
                <SidebarInput
                    aria-label={`Search ${title.toLowerCase()}`}
                    placeholder="Type to search..."
                    value={search}
                    onChange={(event) =>
                        (onSearchChange ?? setInternalSearch)(
                            event.target.value,
                        )
                    }
                />
            </SidebarHeader>
            <SidebarContent>
                <SidebarGroup className="px-0">
                    <SidebarGroupContent>
                        {filteredItems.map((item) => (
                            <div
                                key={item.id}
                                data-active={selectedId === item.id}
                                className="flex items-center border-b text-sm leading-tight last:border-b-0 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground data-[active=true]:bg-sidebar-accent data-[active=true]:text-sidebar-accent-foreground"
                            >
                                <Link
                                    {...item.link}
                                    aria-current={
                                        selectedId === item.id
                                            ? "page"
                                            : undefined
                                    }
                                    className="flex min-w-0 flex-1 items-start gap-3 p-4"
                                >
                                    {item.icon}
                                    <span className="flex min-w-0 flex-col gap-2">
                                        <span className="font-medium break-words">
                                            {item.name}
                                        </span>
                                        {item.description && (
                                            <span className="line-clamp-2 text-xs whitespace-break-spaces">
                                                {item.description}
                                            </span>
                                        )}
                                    </span>
                                </Link>
                                {onEdit && (
                                    <Button
                                        variant="ghost"
                                        size="icon"
                                        className="mr-4"
                                        aria-label={`Edit ${item.name}`}
                                        title={`Edit ${item.name}`}
                                        onClick={() => onEdit(item)}
                                    >
                                        <PencilIcon />
                                    </Button>
                                )}
                            </div>
                        ))}
                        {filteredItems.length === 0 && (
                            <Empty>
                                <EmptyHeader>
                                    <EmptyTitle>
                                        {query
                                            ? "No results found."
                                            : emptyMessage}
                                    </EmptyTitle>
                                </EmptyHeader>
                            </Empty>
                        )}
                    </SidebarGroupContent>
                </SidebarGroup>
            </SidebarContent>
        </Sidebar>
    );
}

function SidebarSelect({
    title,
    items,
    selectedId,
    closeOnSelect = false,
    emptyMessage = "No items yet.",
    onCreateNew,
    onEdit,
}: SidebarListProps) {
    const navigate = useNavigate();
    const { setOpenMobile } = useSidebar();
    // `selectedId` only changes once the target route has loaded, so hold
    // the pick until then instead of flashing back to the old selection.
    const [pending, setPending] = useState<SidebarEntry | null>(null);
    const selected =
        pending ?? items.find((item) => item.id === selectedId) ?? null;

    return (
        <SidebarGroup>
            <SidebarGroupLabel>{title}</SidebarGroupLabel>
            <div className="flex gap-2">
                <Combobox
                    items={items}
                    value={selected}
                    itemToStringLabel={(item) => item.name}
                    itemToStringValue={(item) => item.id}
                    filter={(item, query) =>
                        `${item.name} ${item.description ?? ""}`
                            .toLowerCase()
                            .includes(query.toLowerCase())
                    }
                    isItemEqualToValue={(item, value) => item.id === value.id}
                    onValueChange={(item) => {
                        if (!item) return;
                        setPending(item);
                        if (closeOnSelect) setOpenMobile(false);
                        void navigate(item.link).finally(() =>
                            setPending(null),
                        );
                    }}
                >
                    <ComboboxInput
                        aria-label={title}
                        // 16px keeps iOS Safari from zooming in on focus.
                        className="min-w-0 flex-1 *:data-[slot=input-group-control]:max-md:text-base"
                        placeholder={`Search ${title.toLowerCase()}…`}
                    />
                    <ComboboxContent>
                        <ComboboxEmpty>
                            {items.length ? "No results found." : emptyMessage}
                        </ComboboxEmpty>
                        <ComboboxList>
                            {(item: SidebarEntry) => (
                                <ComboboxItem
                                    key={item.id}
                                    value={item}
                                    className="pr-7"
                                >
                                    {item.icon}
                                    <span className="flex min-w-0 flex-col">
                                        <span className="truncate font-medium">
                                            {item.name}
                                        </span>
                                        {item.description && (
                                            <span className="truncate text-muted-foreground">
                                                {item.description}
                                            </span>
                                        )}
                                    </span>
                                </ComboboxItem>
                            )}
                        </ComboboxList>
                    </ComboboxContent>
                </Combobox>
                {onEdit && selected && (
                    <Button
                        variant="outline"
                        size="icon"
                        aria-label={`Edit ${selected.name}`}
                        onClick={() => onEdit(selected)}
                    >
                        <PencilIcon />
                    </Button>
                )}
                <Button
                    variant="outline"
                    size="icon"
                    aria-label={`Create new ${title.toLowerCase()}`}
                    onClick={onCreateNew}
                >
                    <PlusIcon />
                </Button>
            </div>
        </SidebarGroup>
    );
}
