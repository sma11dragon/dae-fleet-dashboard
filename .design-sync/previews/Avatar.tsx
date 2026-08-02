import {
  Avatar,
  AvatarFallback,
  AvatarGroup,
  AvatarGroupCount,
} from "fleet-dashboard";

export const Sizes = () => (
  <div className="flex items-center gap-4">
    <Avatar size="sm">
      <AvatarFallback>AI</AvatarFallback>
    </Avatar>
    <Avatar>
      <AvatarFallback>SL</AvatarFallback>
    </Avatar>
    <Avatar size="lg">
      <AvatarFallback>NR</AvatarFallback>
    </Avatar>
  </div>
);

export const BrandFallback = () => (
  <div className="flex items-center gap-4">
    <Avatar>
      <AvatarFallback className="bg-[var(--dae-blue-900)] text-white text-[11px] font-semibold">
        SL
      </AvatarFallback>
    </Avatar>
    <Avatar>
      <AvatarFallback className="bg-[var(--dae-blue-400)] text-white text-[11px] font-semibold">
        AI
      </AvatarFallback>
    </Avatar>
    <Avatar>
      <AvatarFallback className="bg-[var(--fleet-success)] text-white text-[11px] font-semibold">
        NR
      </AvatarFallback>
    </Avatar>
  </div>
);

export const Group = () => (
  <AvatarGroup>
    <Avatar>
      <AvatarFallback>AI</AvatarFallback>
    </Avatar>
    <Avatar>
      <AvatarFallback>SL</AvatarFallback>
    </Avatar>
    <Avatar>
      <AvatarFallback>NR</AvatarFallback>
    </Avatar>
    <AvatarGroupCount>+9</AvatarGroupCount>
  </AvatarGroup>
);

export const WithName = () => (
  <div className="flex items-center gap-3">
    <Avatar>
      <AvatarFallback className="bg-[var(--dae-blue-900)] text-white text-[11px] font-semibold">
        AI
      </AvatarFallback>
    </Avatar>
    <div className="leading-tight">
      <p className="text-sm font-medium">Ahmad bin Ismail</p>
      <p className="text-xs text-muted-foreground">Fleet Manager</p>
    </div>
  </div>
);
