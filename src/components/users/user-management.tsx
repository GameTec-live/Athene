import { useRouter } from "@tanstack/react-router";
import {
    type ColumnDef,
    columnFilteringFeature,
    createFilteredRowModel,
    createSortedRowModel,
    flexRender,
    globalFilteringFeature,
    rowSortingFeature,
    type SortingState,
    sortFn_alphanumeric,
    sortFn_datetime,
    tableFeatures,
    useTable,
} from "@tanstack/react-table";
import {
    ArrowDownIcon,
    ArrowUpIcon,
    BanIcon,
    MoreHorizontalIcon,
    SearchIcon,
    ShieldCheckIcon,
    Trash2Icon,
} from "lucide-react";
import { useCallback, useMemo, useState, useTransition } from "react";
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from "#/components/ui/alert-dialog";
import { Avatar, AvatarFallback, AvatarImage } from "#/components/ui/avatar";
import { Badge } from "#/components/ui/badge";
import { Button } from "#/components/ui/button";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuGroup,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuRadioGroup,
    DropdownMenuRadioItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "#/components/ui/dropdown-menu";
import {
    InputGroup,
    InputGroupAddon,
    InputGroupInput,
} from "#/components/ui/input-group";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "#/components/ui/table";
import { toast } from "#/components/ui/toast";
import { authClient } from "#/lib/auth-client";
import type { Role } from "#/lib/permissions";
import type { getUsers } from "#/lib/users.functions";

const features = tableFeatures({
    columnFilteringFeature,
    globalFilteringFeature,
    rowSortingFeature,
    filteredRowModel: createFilteredRowModel(),
    sortedRowModel: createSortedRowModel(),
    sortFns: {
        alphanumeric: sortFn_alphanumeric,
        datetime: sortFn_datetime,
    },
});

const roleOptions = [
    { value: "user", label: "User" },
    { value: "teacher", label: "Teacher" },
    { value: "admin", label: "Admin" },
] as const satisfies { value: Role; label: string }[];

// Better-Auth stores multiple roles as a comma-separated string.
const rolesOf = (user: { role?: string | null }) =>
    (user.role || "user").split(",").map((role) => role.trim());

export type ManagedUser = Awaited<ReturnType<typeof getUsers>>[number];

/** Runs a Better-Auth admin call, reports failures and reloads the user list. */
function useUserAction() {
    const router = useRouter();
    const [pending, startTransition] = useTransition();

    const run = useCallback(
        (
            failure: string,
            action: () => Promise<{ error: { message?: string } | null }>,
            onSuccess?: () => void,
        ) =>
            startTransition(async () => {
                const { error } = await action().catch(() => ({
                    error: { message: "Check your connection and try again." },
                }));
                if (error) {
                    toast.add({
                        title: failure,
                        description: error.message,
                        type: "error",
                    });
                    return;
                }
                onSuccess?.();
                await router.invalidate({
                    filter: (match) =>
                        match.routeId ===
                        "/_authenticated/dashboard/_admin/settings/users",
                    sync: true,
                });
            }),
        [router],
    );

    return { pending, run };
}

/** Searchable admin table for changing roles, banning and deleting accounts. */
export function UserManagement({
    users,
    currentUserId,
}: {
    users: ManagedUser[];
    currentUserId: string;
}) {
    const [search, setSearch] = useState("");
    const [sorting, setSorting] = useState<SortingState>([
        { id: "name", desc: false },
    ]);
    // Kept separately from `deleteOpen` so the dialog keeps its text while closing.
    const [deleteTarget, setDeleteTarget] = useState<ManagedUser | null>(null);
    const [deleteOpen, setDeleteOpen] = useState(false);
    const { pending, run } = useUserAction();

    const columns = useMemo<ColumnDef<typeof features, ManagedUser>[]>(
        () => [
            {
                accessorKey: "name",
                header: "User",
                sortFn: "alphanumeric",
                cell: ({ row }) => (
                    <div className="flex items-center gap-3">
                        <Avatar className="size-8">
                            {row.original.image && (
                                <AvatarImage src={row.original.image} alt="" />
                            )}
                            <AvatarFallback>
                                {row.original.name.slice(0, 2).toUpperCase()}
                            </AvatarFallback>
                        </Avatar>
                        <div className="flex min-w-0 flex-col">
                            <span className="truncate font-medium">
                                {row.original.name}
                                {row.original.id === currentUserId && (
                                    <span className="text-muted-foreground">
                                        {" "}
                                        (you)
                                    </span>
                                )}
                            </span>
                            <span className="truncate text-muted-foreground">
                                {row.original.email}
                            </span>
                        </div>
                    </div>
                ),
            },
            {
                id: "role",
                accessorFn: (user) => rolesOf(user).join(", "),
                header: "Role",
                sortFn: "alphanumeric",
                cell: ({ row }) => (
                    <div className="flex flex-wrap gap-1">
                        {rolesOf(row.original).map((role) => (
                            <Badge
                                key={role}
                                variant={
                                    role === "user" ? "outline" : "secondary"
                                }
                            >
                                {roleOptions.find(
                                    (option) => option.value === role,
                                )?.label ?? role}
                            </Badge>
                        ))}
                    </div>
                ),
            },
            {
                id: "status",
                accessorFn: (user) => (user.banned ? "Banned" : "Active"),
                header: "Status",
                sortFn: "alphanumeric",
                cell: ({ row }) =>
                    row.original.banned ? (
                        <Badge
                            variant="destructive"
                            title={row.original.banReason ?? undefined}
                        >
                            Banned
                        </Badge>
                    ) : (
                        <Badge variant="outline">Active</Badge>
                    ),
            },
            {
                accessorKey: "createdAt",
                header: "Joined",
                sortFn: "datetime",
                cell: ({ row }) => (
                    <time
                        dateTime={new Date(
                            row.original.createdAt,
                        ).toISOString()}
                        className="text-muted-foreground"
                    >
                        {new Date(row.original.createdAt).toLocaleDateString(
                            "en-GB",
                        )}
                    </time>
                ),
            },
            {
                id: "actions",
                header: () => <span className="sr-only">Actions</span>,
                enableSorting: false,
                cell: ({ row }) => {
                    const user = row.original;
                    const role = user.role ?? "user";
                    // Better-Auth rejects banning or deleting yourself; demoting
                    // yourself would lock you out, so your own row stays read-only.
                    const isSelf = user.id === currentUserId;
                    return (
                        <DropdownMenu>
                            <DropdownMenuTrigger
                                render={<Button variant="ghost" size="icon" />}
                                disabled={pending || isSelf}
                                aria-label={`Actions for ${user.name}`}
                            >
                                <MoreHorizontalIcon />
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-40">
                                <DropdownMenuGroup>
                                    <DropdownMenuLabel>Role</DropdownMenuLabel>
                                    <DropdownMenuRadioGroup value={role}>
                                        {roleOptions.map((option) => (
                                            <DropdownMenuRadioItem
                                                key={option.value}
                                                value={option.value}
                                                onClick={() => {
                                                    if (option.value === role)
                                                        return;
                                                    run(
                                                        "Failed to change role",
                                                        () =>
                                                            authClient.admin.setRole(
                                                                {
                                                                    userId: user.id,
                                                                    role: option.value,
                                                                },
                                                            ),
                                                    );
                                                }}
                                            >
                                                {option.label}
                                            </DropdownMenuRadioItem>
                                        ))}
                                    </DropdownMenuRadioGroup>
                                </DropdownMenuGroup>
                                <DropdownMenuSeparator />
                                {user.banned ? (
                                    <DropdownMenuItem
                                        onClick={() =>
                                            run("Failed to unban user", () =>
                                                authClient.admin.unbanUser({
                                                    userId: user.id,
                                                }),
                                            )
                                        }
                                    >
                                        <ShieldCheckIcon />
                                        Unban
                                    </DropdownMenuItem>
                                ) : (
                                    <DropdownMenuItem
                                        onClick={() =>
                                            run("Failed to ban user", () =>
                                                authClient.admin.banUser({
                                                    userId: user.id,
                                                }),
                                            )
                                        }
                                    >
                                        <BanIcon />
                                        Ban
                                    </DropdownMenuItem>
                                )}
                                <DropdownMenuItem
                                    variant="destructive"
                                    onClick={() => {
                                        setDeleteTarget(user);
                                        setDeleteOpen(true);
                                    }}
                                >
                                    <Trash2Icon />
                                    Delete
                                </DropdownMenuItem>
                            </DropdownMenuContent>
                        </DropdownMenu>
                    );
                },
            },
        ],
        [currentUserId, pending, run],
    );

    const table = useTable({
        features,
        data: users,
        columns,
        state: { sorting, globalFilter: search },
        onSortingChange: setSorting,
        onGlobalFilterChange: setSearch,
        enableSortingRemoval: false,
        globalFilterFn: (row, _columnId, value: string) =>
            `${row.original.name} ${row.original.email} ${rolesOf(row.original).join(" ")}`
                .toLowerCase()
                .includes(value.trim().toLowerCase()),
        getRowId: (row) => row.id,
    });

    return (
        <section className="space-y-6" aria-labelledby="users-heading">
            <div className="space-y-1">
                <h1 id="users-heading" className="text-2xl font-semibold">
                    Users
                </h1>
                <p className="text-sm text-muted-foreground" role="status">
                    {users.length} {users.length === 1 ? "account" : "accounts"}
                </p>
            </div>
            <InputGroup className="max-w-sm">
                <InputGroupInput
                    type="search"
                    aria-label="Search users"
                    placeholder="Search users…"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                />
                <InputGroupAddon>
                    <SearchIcon aria-hidden="true" />
                </InputGroupAddon>
            </InputGroup>
            <div className="rounded-lg border">
                <Table className="text-sm">
                    <TableHeader className="bg-muted/50">
                        {table.getHeaderGroups().map((group) => (
                            <TableRow key={group.id}>
                                {group.headers.map((header) => (
                                    <TableHead
                                        key={header.id}
                                        className="px-4"
                                        aria-sort={
                                            header.column.getIsSorted()
                                                ? header.column.getIsSorted() ===
                                                  "desc"
                                                    ? "descending"
                                                    : "ascending"
                                                : undefined
                                        }
                                    >
                                        {header.column.getCanSort() ? (
                                            <button
                                                type="button"
                                                className="flex items-center gap-2 rounded-sm outline-offset-4 focus-visible:outline-2"
                                                onClick={header.column.getToggleSortingHandler()}
                                            >
                                                {flexRender(
                                                    header.column.columnDef
                                                        .header,
                                                    header.getContext(),
                                                )}
                                                {header.column.getIsSorted() ===
                                                "desc" ? (
                                                    <ArrowDownIcon
                                                        aria-hidden="true"
                                                        className="size-4"
                                                    />
                                                ) : header.column.getIsSorted() ? (
                                                    <ArrowUpIcon
                                                        aria-hidden="true"
                                                        className="size-4"
                                                    />
                                                ) : null}
                                            </button>
                                        ) : (
                                            flexRender(
                                                header.column.columnDef.header,
                                                header.getContext(),
                                            )
                                        )}
                                    </TableHead>
                                ))}
                            </TableRow>
                        ))}
                    </TableHeader>
                    <TableBody>
                        {table.getRowModel().rows.map((row) => (
                            <TableRow key={row.id}>
                                {row.getAllCells().map((cell) => (
                                    <TableCell key={cell.id} className="px-4">
                                        {flexRender(
                                            cell.column.columnDef.cell,
                                            cell.getContext(),
                                        )}
                                    </TableCell>
                                ))}
                            </TableRow>
                        ))}
                        {!table.getRowModel().rows.length && (
                            <TableRow>
                                <TableCell
                                    colSpan={columns.length}
                                    className="p-10 text-center text-muted-foreground"
                                >
                                    {search
                                        ? "No matching users."
                                        : "No users yet."}
                                </TableCell>
                            </TableRow>
                        )}
                    </TableBody>
                </Table>
            </div>
            <AlertDialog
                open={deleteOpen}
                onOpenChange={(open) => {
                    if (!pending) setDeleteOpen(open);
                }}
            >
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>
                            Delete {deleteTarget?.name}?
                        </AlertDialogTitle>
                        <AlertDialogDescription>
                            This permanently deletes the Athene account of{" "}
                            {deleteTarget?.email}, including its class, roster
                            and assignment memberships. Their Forgejo account
                            and repositories are not affected, and signing in
                            again creates a new account. Ban the user instead to
                            keep them out.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel disabled={pending}>
                            Cancel
                        </AlertDialogCancel>
                        <AlertDialogAction
                            variant="destructive"
                            disabled={pending}
                            onClick={() => {
                                if (!deleteTarget) return;
                                run(
                                    "Failed to delete user",
                                    () =>
                                        authClient.admin.removeUser({
                                            userId: deleteTarget.id,
                                        }),
                                    () => setDeleteOpen(false),
                                );
                            }}
                        >
                            {pending ? "Deleting…" : "Delete user"}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </section>
    );
}
