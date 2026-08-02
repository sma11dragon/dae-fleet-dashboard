import { LoadingSkeleton } from "fleet-dashboard";

export const Default = () => <LoadingSkeleton />;

export const SingleRow = () => <LoadingSkeleton rows={1} />;

export const TableLength = () => <LoadingSkeleton rows={6} />;
