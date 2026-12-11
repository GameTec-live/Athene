import { CodeIcon, LayoutGridIcon, UploadIcon } from "lucide-react";
import { lazy, Suspense, useId, useRef, useState } from "react";
import { flushSync } from "react-dom";
import * as v from "valibot";
import { Button } from "#/components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "#/components/ui/dialog";
import { Input } from "#/components/ui/input";
import { Label } from "#/components/ui/label";
import { Spinner } from "#/components/ui/spinner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "#/components/ui/tabs";
import { toast } from "#/components/ui/toast";
import { saveAutogradingPreset } from "#/lib/autograding/autograding.functions";
import {
    type ConfigDraft,
    draftToConfig,
    draftToJson,
    parseDraft,
} from "#/lib/autograding/draft";
import { parseConfig, presetSchema } from "#/lib/autograding/schemas";
import { VisualEditor } from "./visual-editor";

const MonacoEditor = lazy(() => import("./monaco-editor"));
type EditorMode = "visual" | "monaco";
type EditorValue =
    | { mode: "visual"; value: ConfigDraft }
    | { mode: "monaco"; value: string };
const editorCookie = "athene-autograding-editor";
const defaultConfig = {
    grading: [{ name: "", command: "", codes: { "0": 1, "1": 0 } }],
    overlays: [],
};

function preferredEditor(): EditorMode {
    if (typeof document === "undefined") return "visual";
    return document.cookie
        .split(";")
        .some((cookie) => cookie.trim() === `${editorCookie}=monaco`)
        ? "monaco"
        : "visual";
}

function rememberEditor(mode: EditorMode) {
    // biome-ignore lint/suspicious/noDocumentCookie: Match the existing sidebar preference and support browsers without Cookie Store.
    document.cookie = `${editorCookie}=${mode}; path=/; max-age=31536000; SameSite=Lax${location.protocol === "https:" ? "; Secure" : ""}`;
}

export function PresetEditor({
    preset,
    onClose,
    onSaved,
}: {
    preset?: { id: string; name: string; configJson: string };
    onClose: () => void;
    onSaved: () => Promise<void>;
}) {
    const id = useId();
    const fileRef = useRef<HTMLInputElement>(null);
    const dialogRef = useRef<HTMLDivElement>(null);
    const fullscreenAnimations = useRef<Animation[]>([]);
    const [editor, setEditor] = useState<EditorValue>(() => {
        const json =
            preset?.configJson ?? JSON.stringify(defaultConfig, null, 4);
        if (preferredEditor() === "visual") {
            const draft = parseDraft(json);
            if (draft) return { mode: "visual", value: draft };
        }
        return { mode: "monaco", value: json };
    });
    const [name, setName] = useState(preset?.name ?? "");
    const [errors, setErrors] = useState<string[]>([]);
    const [saving, setSaving] = useState(false);
    const [monacoLoading, setMonacoLoading] = useState(true);
    const [fullscreen, setFullscreen] = useState(false);
    const config =
        editor.mode === "visual"
            ? draftToConfig(editor.value)
            : parseConfig(editor.value);
    const nameValidation = v.safeParse(presetSchema.entries.name, name);
    const nameError = nameValidation.success
        ? undefined
        : nameValidation.issues[0].message;
    const saveErrors = [
        ...(nameError ? [nameError] : []),
        ...(config.success ? [] : config.errors),
    ];

    function toggleFullscreen() {
        const dialog = dialogRef.current;
        const monaco = dialog?.querySelector<HTMLElement>(
            '[data-slot="autograding-monaco"]',
        );
        const beforeDialog = dialog?.getBoundingClientRect();
        const beforeEditor = monaco?.getBoundingClientRect();
        for (const animation of fullscreenAnimations.current)
            animation.cancel();
        flushSync(() => setFullscreen((current) => !current));
        if (
            !dialog ||
            !monaco ||
            !beforeDialog ||
            !beforeEditor ||
            document.hidden ||
            window.matchMedia("(prefers-reduced-motion: reduce)").matches
        )
            return;

        const afterDialog = dialog.getBoundingClientRect();
        const afterEditor = monaco.getBoundingClientRect();
        const scaleX = beforeDialog.width / afterDialog.width;
        const scaleY = beforeDialog.height / afterDialog.height;
        const animate = (element: HTMLElement, transform: string) =>
            element.animate(
                [
                    { transform, transformOrigin: "top left" },
                    { transform: "none", transformOrigin: "top left" },
                ],
                { duration: 220, easing: "cubic-bezier(0.2, 0, 0, 1)" },
            );
        // Compensate for the dialog's scale so the editor starts at its old bounds.
        const editorX =
            (beforeEditor.left - beforeDialog.left) / scaleX -
            (afterEditor.left - afterDialog.left);
        const editorY =
            (beforeEditor.top - beforeDialog.top) / scaleY -
            (afterEditor.top - afterDialog.top);
        fullscreenAnimations.current = [
            animate(
                dialog,
                `translate(${beforeDialog.left - afterDialog.left}px, ${beforeDialog.top - afterDialog.top}px) scale(${scaleX}, ${scaleY})`,
            ),
            animate(
                monaco,
                `translate(${editorX}px, ${editorY}px) scale(${beforeEditor.width / afterEditor.width / scaleX}, ${beforeEditor.height / afterEditor.height / scaleY})`,
            ),
        ];
    }

    function changeMode(next: EditorMode) {
        if (next === editor.mode) return;
        if (editor.mode === "monaco") {
            const draft = parseDraft(editor.value);
            if (!draft) {
                toast.add({
                    title: "Cannot open visual editor",
                    description:
                        "Fix JSON syntax or unsupported fields first. Your JSON has been kept.",
                    type: "error",
                });
                setErrors([]);
                return;
            }
            setEditor({ mode: "visual", value: draft });
        } else {
            const result = draftToJson(editor.value);
            if (!result.success) {
                setErrors(result.errors);
                return;
            }
            setMonacoLoading(true);
            setEditor({ mode: "monaco", value: result.json });
        }
        setFullscreen(false);
        setErrors([]);
        rememberEditor(next);
    }

    async function upload(file: File) {
        try {
            const text = await file.text();
            const draft = parseDraft(text);
            if (!draft) {
                if (editor.mode !== "monaco") setMonacoLoading(true);
                setEditor({ mode: "monaco", value: text });
                rememberEditor("monaco");
                setErrors([]);
                return;
            }
            setEditor((current) =>
                current.mode === "monaco"
                    ? { mode: "monaco", value: text }
                    : { mode: "visual", value: draft },
            );
            if (!name.trim()) setName(file.name.replace(/\.json$/i, ""));
            setErrors([]);
        } catch {
            setErrors(["Could not read the JSON file."]);
        }
    }

    async function save() {
        if (saving || !config.success || !nameValidation.success) return;
        setErrors([]);
        setSaving(true);
        try {
            await saveAutogradingPreset({
                data: {
                    id: preset?.id,
                    preset: {
                        name: nameValidation.output,
                        config: config.config,
                    },
                },
            });
        } catch {
            setErrors(["Could not save the preset. Please try again."]);
            setSaving(false);
            return;
        }
        await onSaved();
    }

    return (
        <Dialog
            open
            onOpenChange={(open, details) => {
                if (!open && fullscreen && details.reason === "escape-key") {
                    details.cancel();
                    toggleFullscreen();
                    return;
                }
                if (!open && !saving) onClose();
            }}
        >
            <DialogContent
                ref={dialogRef}
                className={`transition-none ${
                    fullscreen
                        ? "top-0 left-0 flex h-dvh max-h-dvh max-w-none flex-col gap-0 translate-x-0 translate-y-0 overflow-hidden rounded-none p-0 sm:max-w-none"
                        : "max-h-[90dvh] overflow-y-auto sm:max-w-5xl"
                }`}
                showCloseButton={!saving && !fullscreen}
            >
                <DialogHeader className={fullscreen ? "sr-only" : "shrink-0"}>
                    <DialogTitle>
                        {preset
                            ? "Edit autograding preset"
                            : "New autograding preset"}
                    </DialogTitle>
                </DialogHeader>
                <form
                    className={
                        fullscreen
                            ? "flex min-h-0 min-w-0 flex-1 flex-col"
                            : "min-w-0"
                    }
                    onSubmit={(event) => {
                        event.preventDefault();
                        void save();
                    }}
                    noValidate
                >
                    <fieldset
                        disabled={saving}
                        className={
                            fullscreen
                                ? "flex min-h-0 min-w-0 flex-1 flex-col"
                                : "min-w-0 space-y-5"
                        }
                    >
                        <div hidden={fullscreen} className="shrink-0 space-y-2">
                            <Label htmlFor={`${id}-name`}>Preset name</Label>
                            <Input
                                id={`${id}-name`}
                                value={name}
                                maxLength={255}
                                placeholder="Enter preset name"
                                required
                                aria-invalid={!!nameError}
                                aria-describedby={
                                    nameError ? `${id}-name-error` : undefined
                                }
                                onChange={(event) =>
                                    setName(event.target.value)
                                }
                            />
                            {nameError && (
                                <p
                                    id={`${id}-name-error`}
                                    className="text-xs text-destructive"
                                >
                                    {nameError}
                                </p>
                            )}
                        </div>
                        <Tabs
                            value={editor.mode}
                            onValueChange={(next) => {
                                if (next === "visual" || next === "monaco")
                                    changeMode(next);
                            }}
                            className={
                                fullscreen ? "min-h-0 flex-1 gap-0" : "gap-5"
                            }
                        >
                            <div
                                className={
                                    fullscreen
                                        ? "hidden"
                                        : "flex shrink-0 flex-wrap items-center justify-between gap-2"
                                }
                            >
                                <TabsList aria-label="Preset editor">
                                    <TabsTrigger value="visual">
                                        <LayoutGridIcon />
                                        Visual editor
                                    </TabsTrigger>
                                    <TabsTrigger
                                        value="monaco"
                                        aria-busy={
                                            editor.mode === "monaco" &&
                                            monacoLoading
                                        }
                                    >
                                        {editor.mode === "monaco" &&
                                        monacoLoading ? (
                                            <Spinner className="size-3.5" />
                                        ) : (
                                            <CodeIcon className="size-3.5" />
                                        )}
                                        Monaco editor
                                    </TabsTrigger>
                                </TabsList>
                                <input
                                    ref={fileRef}
                                    type="file"
                                    accept=".json,application/json"
                                    className="hidden"
                                    aria-label="Upload preset JSON"
                                    onChange={(event) => {
                                        const file = event.target.files?.[0];
                                        if (file) void upload(file);
                                        event.target.value = "";
                                    }}
                                />
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={() => fileRef.current?.click()}
                                >
                                    <UploadIcon />
                                    Upload JSON
                                </Button>
                            </div>
                            {errors.length > 0 && !fullscreen && (
                                <div
                                    role="alert"
                                    className="shrink-0 rounded-md border border-destructive/40 bg-destructive/5 p-3 text-destructive"
                                >
                                    <ul className="list-inside list-disc">
                                        {[...new Set(errors)].map((error) => (
                                            <li key={error}>{error}</li>
                                        ))}
                                    </ul>
                                </div>
                            )}
                            <TabsContent value="visual">
                                {editor.mode === "visual" && (
                                    <VisualEditor
                                        value={editor.value}
                                        onChange={(value) =>
                                            setEditor({ mode: "visual", value })
                                        }
                                    />
                                )}
                            </TabsContent>
                            <TabsContent value="monaco" className="min-h-0">
                                {editor.mode === "monaco" && (
                                    <Suspense
                                        fallback={
                                            <div
                                                className={
                                                    fullscreen
                                                        ? "h-full"
                                                        : "h-[48vh]"
                                                }
                                            />
                                        }
                                    >
                                        <MonacoEditor
                                            fullscreen={fullscreen}
                                            onToggleFullscreen={
                                                toggleFullscreen
                                            }
                                            onLoadingChange={setMonacoLoading}
                                            value={editor.value}
                                            onChange={(value) =>
                                                setEditor({
                                                    mode: "monaco",
                                                    value,
                                                })
                                            }
                                        />
                                    </Suspense>
                                )}
                            </TabsContent>
                        </Tabs>
                        <div
                            className={
                                fullscreen ? "hidden" : "shrink-0 space-y-2"
                            }
                        >
                            {saveErrors.length > 0 && !saving && (
                                <div
                                    id={`${id}-save-errors`}
                                    role="status"
                                    className="text-xs text-muted-foreground"
                                >
                                    <p className="font-medium">
                                        To save this preset, fix the following:
                                    </p>
                                    <ul className="max-h-24 list-inside list-disc overflow-y-auto">
                                        {[...new Set(saveErrors)].map(
                                            (error) => (
                                                <li key={error}>{error}</li>
                                            ),
                                        )}
                                    </ul>
                                </div>
                            )}
                            <DialogFooter>
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={onClose}
                                >
                                    Cancel
                                </Button>
                                <Button
                                    type="submit"
                                    disabled={
                                        saving ||
                                        !config.success ||
                                        !nameValidation.success
                                    }
                                    aria-describedby={
                                        saveErrors.length > 0
                                            ? `${id}-save-errors`
                                            : undefined
                                    }
                                >
                                    {saving ? "Saving…" : "Save preset"}
                                </Button>
                            </DialogFooter>
                        </div>
                    </fieldset>
                </form>
            </DialogContent>
        </Dialog>
    );
}
