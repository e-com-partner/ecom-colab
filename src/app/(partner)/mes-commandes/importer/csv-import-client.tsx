"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Loader2,
  RotateCcw,
  Upload,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useI18n } from "@/lib/i18n";
import { d, formatPrice } from "@/lib/money";
import type {
  CsvCommitCreatedItem,
  CsvCommitFailedItem,
  CsvCommitResult,
  CsvCommitRowPayload,
  CsvPreviewResponse,
  CsvPreviewRow,
} from "@/modules/orders/import-service";

const MAX_BYTES = 200 * 1024;
const COMMIT_CHUNK_SIZE = 10;
const LTR_STYLE = { direction: "ltr", unicodeBidi: "isolate" } as const;

function Ltr({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <bdi dir="ltr" style={LTR_STYLE} className={className}>
      {children}
    </bdi>
  );
}

function fmt(tpl: string, vars: Record<string, string | number>): string {
  let res = tpl;
  for (const [k, v] of Object.entries(vars)) {
    res = res.split(`{${k}}`).join(String(v));
  }
  return res;
}

type ImportReport = {
  created: CsvCommitCreatedItem[];
  failed: CsvCommitFailedItem[];
  skippedCount: number;
};

export function CsvImportClient({
  canonicalConfirmationText,
}: {
  canonicalConfirmationText: string;
}) {
  const router = useRouter();
  const { dict } = useI18n();
  const cDict = dict.orders.csvImport;
  const currency = dict.common.currency;

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [preview, setPreview] = useState<Extract<CsvPreviewResponse, { ok: true }> | null>(null);
  const [checkedRows, setCheckedRows] = useState<Record<number, boolean>>({});
  const [confirmationChecked, setConfirmationChecked] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [commitError, setCommitError] = useState<string | null>(null);
  const [report, setReport] = useState<ImportReport | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const submitGuardRef = useRef(false);

  const selectedValidRows = useMemo(() => {
    if (!preview) return [];
    return preview.rows.filter((r) => r.valid && Boolean(checkedRows[r.rowNumber]));
  }, [preview, checkedRows]);

  const selectedEstimatedEarning = useMemo(() => {
    return selectedValidRows
      .reduce((acc, r) => acc.plus(d(r.estimatedEarning ?? 0)), d(0))
      .toNumber();
  }, [selectedValidRows]);

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0] ?? null;
    setPreviewError(null);
    setCommitError(null);
    setPreview(null);
    setReport(null);
    setConfirmationChecked(false);
    setCheckedRows({});

    if (!file) {
      setSelectedFile(null);
      return;
    }
    if (file.size > MAX_BYTES) {
      setSelectedFile(null);
      setPreviewError(cDict.errFileTooLarge);
      return;
    }
    setSelectedFile(file);
  }

  async function handleAnalyzePreview() {
    if (!selectedFile || analyzing || submitting) return;
    if (selectedFile.size > MAX_BYTES) {
      setPreviewError(cDict.errFileTooLarge);
      return;
    }

    setAnalyzing(true);
    setPreviewError(null);
    setCommitError(null);
    setReport(null);
    setConfirmationChecked(false);

    try {
      const formData = new FormData();
      formData.append("file", selectedFile);
      const res = await fetch("/api/partner/orders/import/preview", {
        method: "POST",
        body: formData,
      });
      const json = (await res.json()) as CsvPreviewResponse | { ok: false; error?: string };
      if (!res.ok || !json.ok) {
        setPreview(null);
        setCheckedRows({});
        setPreviewError((json as { error?: string }).error ?? cDict.errServerUnexpected);
        return;
      }

      const initialChecked: Record<number, boolean> = {};
      for (const row of json.rows) {
        initialChecked[row.rowNumber] = row.defaultSelected;
      }
      setPreview(json);
      setCheckedRows(initialChecked);
    } catch {
      setPreviewError(dict.orders.networkError);
    } finally {
      setAnalyzing(false);
    }
  }

  function toggleRow(row: CsvPreviewRow, next: boolean) {
    if (!row.valid || submitting) return;
    setCheckedRows((prev) => ({ ...prev, [row.rowNumber]: next }));
  }

  async function handleCommit() {
    if (submitGuardRef.current || submitting || !preview) return;
    if (!confirmationChecked) {
      setCommitError(cDict.errConfirmationRequired);
      return;
    }
    if (selectedValidRows.length === 0) {
      setCommitError(cDict.errNoValidSelected);
      return;
    }

    submitGuardRef.current = true;
    setSubmitting(true);
    setCommitError(null);
    setProgress({ done: 0, total: selectedValidRows.length });

    const allCreated: CsvCommitCreatedItem[] = [];
    const allFailed: CsvCommitFailedItem[] = [];
    const skippedCount = preview.rows.length - selectedValidRows.length;

    try {
      for (let i = 0; i < selectedValidRows.length; i += COMMIT_CHUNK_SIZE) {
        const chunk = selectedValidRows.slice(i, i + COMMIT_CHUNK_SIZE);
        const payloadRows: CsvCommitRowPayload[] = chunk.map((r) => ({
          rowNumber: r.rowNumber,
          productRef: r.productRef,
          quantityRaw: r.quantityRaw,
          sellingPriceRaw: r.sellingPriceRaw,
          customerFullName: r.customerFullName,
          phoneRaw: r.phoneRaw,
          governorateRaw: r.governorateRaw,
          city: r.city,
          address: r.address,
          notes: r.notes,
          allowDuplicate: r.isDuplicate,
        }));

        const res = await fetch("/api/partner/orders/import/commit", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            rows: payloadRows,
            confirmationAccepted: true,
            confirmationText: canonicalConfirmationText,
          }),
        });

        const json = (await res.json()) as
          | CsvCommitResult
          | { ok: false; error?: string };

        if (!res.ok || !json.ok) {
          setCommitError((json as { error?: string }).error ?? cDict.errServerUnexpected);
          if (allCreated.length > 0 || allFailed.length > 0) {
            setReport({ created: allCreated, failed: allFailed, skippedCount });
            setPreview(null);
            router.refresh();
          }
          return;
        }

        allCreated.push(...json.created);
        allFailed.push(...json.failed);
        setProgress({
          done: Math.min(i + chunk.length, selectedValidRows.length),
          total: selectedValidRows.length,
        });
      }

      setReport({ created: allCreated, failed: allFailed, skippedCount });
      setPreview(null);
      setConfirmationChecked(false);
      router.refresh();
    } catch {
      setCommitError(dict.orders.networkError);
    } finally {
      setSubmitting(false);
      setProgress(null);
      submitGuardRef.current = false;
    }
  }

  function handleReset() {
    setSelectedFile(null);
    setPreview(null);
    setPreviewError(null);
    setCommitError(null);
    setReport(null);
    setCheckedRows({});
    setConfirmationChecked(false);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  return (
    <div className="space-y-5">
      {/* Step 1: Download template + upload CSV */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <FileSpreadsheet className="h-4 w-4 text-primary shrink-0" aria-hidden="true" />
            <span>{cDict.step1Title}</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <Button asChild variant="outline" size="sm">
              <a
                href="/api/partner/orders/import/template"
                download="modele-import-commandes.csv"
                data-testid="csv-download-template"
              >
                <Download className="h-4 w-4 me-1.5 shrink-0" aria-hidden="true" />
                {cDict.downloadTemplate}
              </a>
            </Button>
            <Button asChild variant="outline" size="sm">
              <a
                href="/api/partner/orders/import/products"
                download="mes-produits-assignes.csv"
                data-testid="csv-download-products"
              >
                <Download className="h-4 w-4 me-1.5 shrink-0" aria-hidden="true" />
                {cDict.downloadProducts}
              </a>
            </Button>
          </div>

          <p className="text-xs leading-relaxed text-muted-foreground">{cDict.limitsNote}</p>

          <div className="flex flex-wrap items-center gap-3 rounded-lg border border-dashed p-3 bg-muted/20">
            <input
              ref={fileInputRef}
              id="csv-import-file"
              type="file"
              accept=".csv,text/csv"
              onChange={handleFileChange}
              className="sr-only"
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={analyzing || submitting}
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload className="h-4 w-4 me-1.5 shrink-0" aria-hidden="true" />
              {cDict.chooseFile}
            </Button>

            <span className="min-w-0 flex-1 truncate text-xs text-muted-foreground">
              {selectedFile ? <Ltr>{selectedFile.name}</Ltr> : cDict.noFileChosen}
            </span>

            <Button
              type="button"
              size="sm"
              disabled={!selectedFile || analyzing || submitting}
              onClick={handleAnalyzePreview}
              data-testid="csv-analyze-btn"
            >
              {analyzing ? (
                <>
                  <Loader2 className="h-4 w-4 me-1.5 animate-spin shrink-0" aria-hidden="true" />
                  {cDict.analyzingButton}
                </>
              ) : (
                cDict.analyzeButton
              )}
            </Button>
          </div>

          {previewError && (
            <div
              role="alert"
              data-testid="csv-preview-error"
              className="flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{previewError}</span>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Step 2: Read-only Preview */}
      {preview && (
        <Card data-testid="csv-preview-card">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">{cDict.previewTitle}</CardTitle>
            <p className="text-xs text-muted-foreground">{cDict.previewHint}</p>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="outline" className="gap-1">
                <span>{cDict.totalRowsLabel.split("{count}")[0]}</span>
                <Ltr>{preview.summary.total}</Ltr>
              </Badge>
              <Badge variant="success" className="gap-1">
                <span>{cDict.validRowsLabel.split("{count}")[0]}</span>
                <Ltr>{preview.summary.valid}</Ltr>
              </Badge>
              {preview.summary.errors > 0 && (
                <Badge variant="destructive" className="gap-1">
                  <span>{cDict.errorRowsLabel.split("{count}")[0]}</span>
                  <Ltr>{preview.summary.errors}</Ltr>
                </Badge>
              )}
              {preview.summary.duplicates > 0 && (
                <Badge variant="warning" className="gap-1">
                  <span>{cDict.duplicateRowsLabel.split("{count}")[0]}</span>
                  <Ltr>{preview.summary.duplicates}</Ltr>
                </Badge>
              )}
              <Badge variant="secondary" className="gap-1">
                <span>{cDict.estimatedGainLabel.split("{amount}")[0]}</span>
                <Ltr>
                  {formatPrice(selectedEstimatedEarning)} {currency}
                </Ltr>
              </Badge>
            </div>

            {/* Mobile card layout (< md) */}
            <div className="space-y-3 md:hidden">
              {preview.rows.map((row) => {
                const isChecked = row.valid && Boolean(checkedRows[row.rowNumber]);
                return (
                  <div
                    key={row.rowNumber}
                    data-testid={`csv-mobile-row-${row.rowNumber}`}
                    className="rounded-lg border p-3 space-y-2 bg-background"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Checkbox
                          checked={isChecked}
                          disabled={!row.valid || submitting}
                          onCheckedChange={(v) => toggleRow(row, v === true)}
                          aria-label={`${cDict.colRow} ${row.rowNumber}`}
                        />
                        <span className="text-xs font-semibold">
                          {cDict.colRow} <Ltr>#{row.rowNumber}</Ltr>
                        </span>
                      </div>
                      {!row.valid ? (
                        <Badge variant="destructive">{cDict.statusError}</Badge>
                      ) : row.isDuplicate ? (
                        <Badge variant="warning">{cDict.statusDuplicate}</Badge>
                      ) : (
                        <Badge variant="success">{cDict.statusValid}</Badge>
                      )}
                    </div>

                    <div className="text-xs space-y-1">
                      <div className="font-medium">
                        {row.productName ?? row.productRef}{" "}
                        {row.quantity !== null && (
                          <span className="text-muted-foreground">
                            ({cDict.qtyPrefix} <Ltr>{row.quantity}</Ltr>)
                          </span>
                        )}
                      </div>
                      <div className="text-muted-foreground">
                        {row.customerFullName} · <Ltr>{row.normalizedPhone || row.phoneRaw}</Ltr>
                      </div>
                      <div className="text-muted-foreground">
                        {row.normalizedGovernorate ?? row.governorateRaw}
                        {row.city ? ` — ${row.city}` : ""}
                      </div>
                      {row.unitSellingPrice !== null && (
                        <div className="flex flex-wrap gap-x-3 gap-y-1 pt-1">
                          <span>
                            <Ltr>
                              {formatPrice(row.totalAmount ?? 0)} {currency}
                            </Ltr>
                          </span>
                          <span className="font-medium text-emerald-600 dark:text-emerald-400">
                            {cDict.estGainPrefix}:{" "}
                            <Ltr>
                              {formatPrice(row.estimatedEarning ?? 0)} {currency}
                            </Ltr>
                          </span>
                        </div>
                      )}
                    </div>

                    {row.errors.length > 0 && (
                      <ul className="space-y-1 text-xs text-destructive">
                        {row.errors.map((err, idx) => (
                          <li key={idx} className="flex items-start gap-1.5">
                            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            <span>{err}</span>
                          </li>
                        ))}
                      </ul>
                    )}

                    {row.duplicateWarnings.length > 0 && (
                      <ul className="space-y-1 text-xs text-amber-700 dark:text-amber-300">
                        {row.duplicateWarnings.map((warn, idx) => (
                          <li key={idx} className="flex items-start gap-1.5">
                            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            <span>{warn}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Desktop table layout (>= md) */}
            <div className="hidden md:block rounded-lg border overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-12 text-center">{cDict.colSelect}</TableHead>
                    <TableHead className="w-16">{cDict.colRow}</TableHead>
                    <TableHead>{cDict.colStatus}</TableHead>
                    <TableHead>{cDict.colProduct}</TableHead>
                    <TableHead>{cDict.colCustomer}</TableHead>
                    <TableHead>{cDict.colAmounts}</TableHead>
                    <TableHead>{cDict.colMessages}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {preview.rows.map((row) => {
                    const isChecked = row.valid && Boolean(checkedRows[row.rowNumber]);
                    return (
                      <TableRow key={row.rowNumber} data-testid={`csv-preview-row-${row.rowNumber}`}>
                        <TableCell className="text-center">
                          <Checkbox
                            checked={isChecked}
                            disabled={!row.valid || submitting}
                            onCheckedChange={(v) => toggleRow(row, v === true)}
                            aria-label={`${cDict.colRow} ${row.rowNumber}`}
                          />
                        </TableCell>
                        <TableCell className="text-xs font-medium">
                          <Ltr>#{row.rowNumber}</Ltr>
                        </TableCell>
                        <TableCell>
                          {!row.valid ? (
                            <Badge variant="destructive">{cDict.statusError}</Badge>
                          ) : row.isDuplicate ? (
                            <Badge variant="warning">{cDict.statusDuplicate}</Badge>
                          ) : (
                            <Badge variant="success">{cDict.statusValid}</Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-xs">
                          <div className="font-medium">{row.productName ?? row.productRef}</div>
                          <div className="text-muted-foreground">
                            <Ltr>{row.productRef}</Ltr>
                            {row.quantity !== null && (
                              <span className="ms-2">
                                ({cDict.qtyPrefix} <Ltr>{row.quantity}</Ltr>)
                              </span>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="text-xs">
                          <div className="font-medium">{row.customerFullName}</div>
                          <div className="text-muted-foreground">
                            <Ltr>{row.normalizedPhone || row.phoneRaw}</Ltr>
                            {" · "}
                            {row.normalizedGovernorate ?? row.governorateRaw}
                            {row.city ? ` (${row.city})` : ""}
                          </div>
                        </TableCell>
                        <TableCell className="text-xs whitespace-nowrap">
                          {row.unitSellingPrice !== null ? (
                            <div className="space-y-0.5">
                              <div>
                                <Ltr>
                                  {formatPrice(row.totalAmount ?? 0)} {currency}
                                </Ltr>
                              </div>
                              <div className="text-emerald-600 dark:text-emerald-400 font-medium">
                                {cDict.estGainPrefix}:{" "}
                                <Ltr>
                                  {formatPrice(row.estimatedEarning ?? 0)} {currency}
                                </Ltr>
                              </div>
                              <div className="text-[11px] text-muted-foreground">
                                {row.isCustomPrice ? cDict.customPriceTag : cDict.catalogPriceTag}
                              </div>
                            </div>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </TableCell>
                        <TableCell className="text-xs max-w-xs">
                          {row.errors.length === 0 && row.duplicateWarnings.length === 0 ? (
                            <span className="text-muted-foreground">—</span>
                          ) : (
                            <ul className="space-y-1">
                              {row.errors.map((err, idx) => (
                                <li key={`e-${idx}`} className="text-destructive">
                                  {err}
                                </li>
                              ))}
                              {row.duplicateWarnings.map((warn, idx) => (
                                <li
                                  key={`w-${idx}`}
                                  className="text-amber-700 dark:text-amber-300"
                                >
                                  {warn}
                                </li>
                              ))}
                            </ul>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>

            {/* Step 3: Confirmation & Submit */}
            <div className="rounded-lg border p-4 space-y-3 bg-muted/20">
              <h3 className="text-sm font-semibold">{cDict.confirmSectionTitle}</h3>
              <label className="flex items-start gap-2.5 text-sm cursor-pointer">
                <Checkbox
                  checked={confirmationChecked}
                  disabled={submitting}
                  onCheckedChange={(v) => setConfirmationChecked(v === true)}
                  aria-label={canonicalConfirmationText}
                  data-testid="csv-confirmation-checkbox"
                />
                <span className="leading-snug">{cDict.confirmCheckboxText}</span>
              </label>

              {commitError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/10 p-2.5 text-xs text-destructive"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{commitError}</span>
                </div>
              )}

              {progress && (
                <div className="space-y-1.5" data-testid="csv-progress">
                  <div className="text-xs font-medium text-muted-foreground">
                    {cDict.creatingProgress.split("{done}")[0]}
                    <Ltr>{`${progress.done} / ${progress.total}`}</Ltr>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full bg-primary transition-all"
                      style={{
                        width: `${Math.round((progress.done / Math.max(1, progress.total)) * 100)}%`,
                      }}
                    />
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <Button
                  type="button"
                  disabled={
                    submitting || !confirmationChecked || selectedValidRows.length === 0
                  }
                  onClick={handleCommit}
                  data-testid="csv-commit-btn"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 me-1.5 animate-spin shrink-0" aria-hidden="true" />
                      {fmt(cDict.creatingProgress, {
                        done: progress?.done ?? 0,
                        total: progress?.total ?? selectedValidRows.length,
                      })}
                    </>
                  ) : (
                    fmt(cDict.createSelectedButton, { count: selectedValidRows.length })
                  )}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={submitting}
                  onClick={handleReset}
                >
                  <RotateCcw className="h-4 w-4 me-1.5" aria-hidden="true" />
                  {cDict.importAnother}
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Creation Report */}
      {report && (
        <Card data-testid="csv-import-report">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" aria-hidden="true" />
              <span>{cDict.reportTitle}</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="success">
                {fmt(cDict.reportCreatedCount, { count: report.created.length })}
              </Badge>
              {report.failed.length > 0 && (
                <Badge variant="destructive">
                  {fmt(cDict.reportFailedCount, { count: report.failed.length })}
                </Badge>
              )}
              {report.skippedCount > 0 && (
                <Badge variant="outline">
                  {fmt(cDict.reportSkippedCount, { count: report.skippedCount })}
                </Badge>
              )}
            </div>

            {report.created.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  {cDict.reportCreatedHeading}
                </h4>
                <div className="divide-y rounded-lg border">
                  {report.created.map((item) => (
                    <div
                      key={item.orderId}
                      className="flex flex-wrap items-center justify-between gap-2 p-2.5 text-xs"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="font-semibold">
                          <Link
                            href={`/mes-commandes/${item.orderId}`}
                            className="text-primary hover:underline"
                          >
                            <Ltr>#{item.orderNumber}</Ltr>
                          </Link>{" "}
                          · {item.customerFullName}
                        </div>
                        <div className="text-muted-foreground">{item.productName}</div>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <span>
                          <Ltr>
                            {formatPrice(item.totalAmount)} {currency}
                          </Ltr>
                        </span>
                        <span className="font-semibold text-emerald-600 dark:text-emerald-400 inline-flex items-center gap-1">
                          <Ltr>+{formatPrice(item.partnerEarning)}</Ltr>
                          <span>{currency}</span>
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {report.failed.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-xs font-semibold uppercase tracking-wide text-destructive">
                  {cDict.reportFailedHeading}
                </h4>
                <div className="divide-y rounded-lg border border-destructive/30">
                  {report.failed.map((item, idx) => (
                    <div key={`${item.rowNumber}-${idx}`} className="p-2.5 text-xs space-y-0.5">
                      <div className="font-medium">
                        {cDict.colRow} <Ltr>#{item.rowNumber}</Ltr> · {item.customerFullName} (
                        <Ltr>{item.productRef}</Ltr>)
                      </div>
                      <div className="text-destructive">{item.reason}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2">
              <Button type="button" variant="outline" size="sm" onClick={handleReset}>
                <RotateCcw className="h-4 w-4 me-1.5" aria-hidden="true" />
                {cDict.importAnother}
              </Button>
              <Button asChild size="sm">
                <Link href="/mes-commandes">{cDict.backToOrders}</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
