import { Button } from "fleet-dashboard";
import { Plus, Download, Trash2, ChevronRight } from "lucide-react";

export const Variants = () => (
  <div className="flex flex-wrap items-center gap-3">
    <Button>Add vehicle</Button>
    <Button variant="secondary">Export CSV</Button>
    <Button variant="outline">Filter</Button>
    <Button variant="ghost">Cancel</Button>
    <Button variant="destructive">Suspend card</Button>
    <Button variant="link">View fuel policy</Button>
  </div>
);

export const Sizes = () => (
  <div className="flex flex-wrap items-center gap-3">
    <Button size="xs">XS</Button>
    <Button size="sm">Small</Button>
    <Button size="default">Default</Button>
    <Button size="lg">Large</Button>
  </div>
);

export const WithIcons = () => (
  <div className="flex flex-wrap items-center gap-3">
    <Button>
      <Plus className="w-4 h-4" />
      Add driver
    </Button>
    <Button variant="outline">
      <Download className="w-4 h-4" />
      Download report
    </Button>
    <Button variant="destructive">
      <Trash2 className="w-4 h-4" />
      Delete
    </Button>
    <Button variant="ghost">
      Next
      <ChevronRight className="w-4 h-4" />
    </Button>
  </div>
);

export const IconOnly = () => (
  <div className="flex flex-wrap items-center gap-3">
    <Button size="icon-xs" variant="ghost" aria-label="Add">
      <Plus className="w-3.5 h-3.5" />
    </Button>
    <Button size="icon-sm" variant="outline" aria-label="Download">
      <Download className="w-4 h-4" />
    </Button>
    <Button size="icon" aria-label="Add">
      <Plus className="w-4 h-4" />
    </Button>
    <Button size="icon-lg" variant="destructive" aria-label="Delete">
      <Trash2 className="w-5 h-5" />
    </Button>
  </div>
);

export const Disabled = () => (
  <div className="flex flex-wrap items-center gap-3">
    <Button disabled>Add vehicle</Button>
    <Button variant="secondary" disabled>
      Export CSV
    </Button>
    <Button variant="outline" disabled>
      Filter
    </Button>
    <Button variant="destructive" disabled>
      Suspend card
    </Button>
  </div>
);
