import React, { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { EmptyState } from "../../../components/common/EmptyState";
import { ErrorState } from "../../../components/common/ErrorState";
import { PageSeo } from "../../../components/common/PageSeo";
import { Pagination } from "../../../components/common/Pagination";
import { ConfirmModal } from "../../../components/modal/ConfirmModal";
import { TableSkeleton } from "../../../components/skeleton";
import { DEFAULT_ADMIN_PAGE_SIZE } from "../../../constants/pagination";
import { useAuthQuery } from "../../../hooks/useAuthQuery";
import { useToast } from "../../../hooks/useToast";
import { queryClient } from "../../../hooks/queryClient";
import { queryKeys } from "../../../hooks/queryKeys";
import { getErrorMessage } from "../../../utils/ErrorHandling";
import { billingApi } from "../../../services/apis/shared/BillingAPIs";
import { AdjustInvoiceModal } from "./components/AdjustInvoiceModal";
import { AdminInvoiceDetailModal } from "./components/AdminInvoiceDetailModal";
import { AdminInvoicesTable } from "./components/AdminInvoicesTable";
import {
  INVOICE_STATUS_OPTIONS,
  INVOICE_TYPE_OPTIONS,
  type AdminInvoiceItem,
  type InvoiceDetail,
  type InvoicePaymentItem,
} from "../../../types/dtos/BillingDtos";
import styles from "./AdminInvoicesAuditPage.module.css";

export const AdminInvoicesAuditPage: React.FC = () => {
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const leaseIdParam = searchParams.get("leaseId");
  const parsedLeaseId =
    leaseIdParam && /^\d+$/.test(leaseIdParam) ? Number(leaseIdParam) : undefined;
  const urlSearchParam = searchParams.get("search") ?? "";
  const urlContextParam = searchParams.get("context") ?? "";

  const [searchInput, setSearchInput] = useState<string>(urlSearchParam);
  const [appliedSearch, setAppliedSearch] = useState<string>(urlSearchParam);
  const [districtInput, setDistrictInput] = useState("");
  const [appliedDistrict, setAppliedDistrict] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_ADMIN_PAGE_SIZE);

  const [adjustingInvoice, setAdjustingInvoice] = useState<AdminInvoiceItem | null>(null);
  const [cancellingInvoice, setCancellingInvoice] = useState<AdminInvoiceItem | null>(null);
  const [cancelBusy, setCancelBusy] = useState(false);

  const [detailModalInvoice, setDetailModalInvoice] = useState<InvoiceDetail | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [refundingPayment, setRefundingPayment] = useState<InvoicePaymentItem | null>(null);
  const [refundBusy, setRefundBusy] = useState(false);

  const filterParams = useMemo(
    () => ({
      status: statusFilter || undefined,
      type: typeFilter || undefined,
      district: appliedDistrict || undefined,
      leaseId: parsedLeaseId,
      search: appliedSearch || undefined,
      page,
      pageSize,
    }),
    [statusFilter, typeFilter, appliedDistrict, parsedLeaseId, appliedSearch, page, pageSize]
  );

  const { data, isPending, isFetching, isError, error, refetch } = useAuthQuery(
    (signal) => billingApi.getAdminInvoices(filterParams, signal),
    queryKeys.billing.adminInvoices(filterParams)
  );

  const items = data?.items ?? [];

  const openDetails = async (invoiceId: number) => {
    setLoadingDetail(true);
    try {
      const detail = await billingApi.getInvoiceById(invoiceId);
      setDetailModalInvoice(detail);
    } catch (err) {
      toast.error(getErrorMessage(err, "Failed to load invoice payment history."));
    } finally {
      setLoadingDetail(false);
    }
  };

  const handleConfirmCancelInvoice = async () => {
    if (!cancellingInvoice) return;
    setCancelBusy(true);
    try {
      await billingApi.updateAdminInvoiceStatus(cancellingInvoice.invoiceId, "Cancelled");
      toast.success(
        `Invoice for ${cancellingInvoice.tenantName} (${cancellingInvoice.propertyAddress}) cancelled.`
      );
      setCancellingInvoice(null);
      await queryClient.invalidateQueries({ queryKey: queryKeys.billing.all });
    } catch (err) {
      toast.error(getErrorMessage(err, "Failed to cancel invoice."));
      setCancellingInvoice(null);
    } finally {
      setCancelBusy(false);
    }
  };

  const handleConfirmRefund = async () => {
    if (!refundingPayment) return;
    setRefundBusy(true);
    try {
      const updated = await billingApi.markPaymentRefunded(refundingPayment.paymentId);
      setDetailModalInvoice(updated);
      toast.success(
        `Payment ${refundingPayment.transactionRef || ""} marked as Refunded. Invoice status is now ${updated.status}.`
      );
      setRefundingPayment(null);
      await queryClient.invalidateQueries({ queryKey: queryKeys.billing.all });
    } catch (err) {
      toast.error(getErrorMessage(err, "Failed to mark payment as refunded."));
      setRefundingPayment(null);
    } finally {
      setRefundBusy(false);
    }
  };

  const clearAllFilters = () => {
    setSearchInput("");
    setAppliedSearch("");
    setDistrictInput("");
    setAppliedDistrict("");
    setStatusFilter("");
    setTypeFilter("");
    setSearchParams({});
    setPage(1);
  };

  return (
    <div className={styles.pageContainer}>
      <PageSeo title="Invoices & Payments Audit" />
      <div className="page-header">
        <div>
          <h2>Invoices & Payments Audit</h2>
          <p className="subtitle">
            Audit tenant invoices, apply signed adjustments (+/-), cancel unpaid bills, and mark
            completed payments as refunded
            {isFetching && !isPending ? " · Refreshing..." : ""}
          </p>
        </div>
        <button type="button" className="btn btn-outline" onClick={refetch}>
          Refresh
        </button>
      </div>

      {parsedLeaseId && (
        <div className="pending-banner" role="status">
          <div>
            <strong>Complaint Lease Filter Active:</strong>{" "}
            {urlContextParam || "Showing invoices for the selected complaint's lease contract."}
          </div>
          <button type="button" className="btn btn-outline btn-sm" onClick={clearAllFilters}>
            Show All Invoices
          </button>
        </div>
      )}

      <div className="card">
        <form
          className="toolbar"
          onSubmit={(e) => {
            e.preventDefault();
            setAppliedSearch(searchInput.trim());
            setAppliedDistrict(districtInput.trim());
            setPage(1);
          }}
        >
          <input
            type="search"
            aria-label="Search invoices"
            placeholder="Search by Name, Username, Email, Property, or Tx Ref..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
          />
          <input
            aria-label="Filter by district"
            placeholder="District..."
            value={districtInput}
            onChange={(e) => setDistrictInput(e.target.value)}
          />
          <select
            aria-label="Filter by invoice status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All Statuses</option>
            {INVOICE_STATUS_OPTIONS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter by invoice type"
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All Types</option>
            {INVOICE_TYPE_OPTIONS.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
          <button type="submit" className="btn btn-primary">
            Search
          </button>
          {(searchInput || districtInput || statusFilter || typeFilter || parsedLeaseId) && (
            <button type="button" className="btn btn-outline" onClick={clearAllFilters}>
              Reset
            </button>
          )}
        </form>

        {isPending && !data ? (
          <TableSkeleton rows={6} columns={8} label="Loading platform invoices..." />
        ) : isError && !data ? (
          <ErrorState
            error={error}
            fallbackMessage="Failed to load platform invoices."
            onRetry={refetch}
          />
        ) : items.length === 0 ? (
          <EmptyState
            title="No matching invoices"
            description="No tenant invoices match your filters."
            actionLabel="Reset Filters"
            onAction={clearAllFilters}
          />
        ) : (
          <>
            <AdminInvoicesTable
              items={items}
              loadingDetail={loadingDetail}
              onOpenDetail={(id) => void openDetails(id)}
              onOpenAdjust={setAdjustingInvoice}
              onOpenCancel={setCancellingInvoice}
            />

            {data && (
              <Pagination
                page={data.page}
                totalPages={data.totalPages}
                totalCount={data.totalCount}
                pageSize={data.pageSize}
                onPageChange={setPage}
                onPageSizeChange={(next) => {
                  setPageSize(next);
                  setPage(1);
                }}
              />
            )}
          </>
        )}
      </div>

      <AdjustInvoiceModal
        invoice={adjustingInvoice}
        onClose={() => setAdjustingInvoice(null)}
        onAdjusted={() => {
          toast.success("Invoice adjusted and audit penalty recorded.");
          void queryClient.invalidateQueries({ queryKey: queryKeys.billing.all });
        }}
      />

      <ConfirmModal
        open={cancellingInvoice != null}
        title="Cancel Unpaid Invoice"
        message={
          cancellingInvoice
            ? `Cancel the ${cancellingInvoice.type} invoice for ${cancellingInvoice.tenantName} at "${cancellingInvoice.propertyAddress}"?`
            : ""
        }
        confirmLabel="Cancel Invoice"
        variant="danger"
        busy={cancelBusy}
        onConfirm={handleConfirmCancelInvoice}
        onCancel={() => setCancellingInvoice(null)}
      />

      <AdminInvoiceDetailModal
        invoice={detailModalInvoice}
        busy={refundBusy}
        onClose={() => setDetailModalInvoice(null)}
        onRequestRefund={setRefundingPayment}
      />

      <ConfirmModal
        open={refundingPayment != null}
        title="Mark Payment as Refunded"
        message={
          refundingPayment
            ? `Mark payment ${refundingPayment.transactionRef || ""} (${refundingPayment.amountPaid.toLocaleString()} EGP) as Refunded? The parent invoice status will automatically recalculate.`
            : ""
        }
        confirmLabel="Mark Refunded"
        variant="warning"
        busy={refundBusy}
        onConfirm={handleConfirmRefund}
        onCancel={() => setRefundingPayment(null)}
      />
    </div>
  );
};
