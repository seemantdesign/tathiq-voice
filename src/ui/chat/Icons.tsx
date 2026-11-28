import type { ReactNode } from "react";

function Icon({ size = 18, children }: { size?: number; children: ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

export const DocumentIcon = () => (
  <Icon>
    <path d="M7 3h7l5 5v13H7z" />
    <path d="M14 3v5h5M10 13h6M10 17h6" />
  </Icon>
);

export const EnvelopeIcon = ({ size }: { size?: number }) => (
  <Icon size={size}>
    <path d="M4 6l8 6 8-6" />
    <rect x="3" y="5" width="18" height="14" rx="2" />
  </Icon>
);

export const MoreIcon = () => (
  <svg
    width={18}
    height={18}
    viewBox="0 0 24 24"
    fill="currentColor"
    aria-hidden="true"
  >
    <circle cx="5" cy="12" r="1.7" />
    <circle cx="12" cy="12" r="1.7" />
    <circle cx="19" cy="12" r="1.7" />
  </svg>
);

export const CloseIcon = () => (
  <Icon>
    <path d="M6 6l12 12M18 6L6 18" />
  </Icon>
);

export const SendIcon = () => (
  <Icon>
    <path d="M12 19V5M6 11l6-6 6 6" />
  </Icon>
);

export const LockIcon = () => (
  <Icon size={13}>
    <rect x="5" y="11" width="14" height="10" rx="2" />
    <path d="M8 11V8a4 4 0 0 1 8 0v3" />
  </Icon>
);

export const DownIcon = () => (
  <Icon size={14}>
    <path d="M12 5v14M6 13l6 6 6-6" />
  </Icon>
);

export const QMark = ({ className }: { className?: string }) => (
  <svg className={className} viewBox="0 0 349 395" aria-hidden="true">
    <path
      fill="var(--accent)"
      d="M114.818 10.3883C149.446 -2.0534 187.176 -3.35389 222.599 6.67305C258.022 16.7 289.32 37.5399 312.008 66.2056C334.695 94.8714 347.608 129.892 348.894 166.247C350.18 202.602 339.774 238.426 319.167 268.584C298.56 298.742 268.811 321.687 234.182 334.128L251.982 382.404C254.577 389.443 248.588 396.504 241.218 394.72C184.608 381.019 83.0681 337.981 36.9918 278.311C14.3042 249.645 1.39241 214.625 0.106344 178.27C-1.17972 141.915 9.22627 106.091 29.833 75.9325C50.4397 45.7744 80.1892 22.8301 114.818 10.3883ZM200.9 93.2415C184.1 88.4862 166.206 89.1032 149.784 95.0039C133.361 100.905 119.252 111.786 109.479 126.089C99.7057 140.392 94.7703 157.382 95.3803 174.624C95.9903 191.866 104.062 207.171 112.874 222.07C131.494 253.55 189.348 285.264 222.851 293.175L206.395 248.542C222.818 242.641 236.927 231.759 246.7 217.457C256.472 203.154 261.408 186.164 260.798 168.922C260.188 151.68 254.064 135.071 243.304 121.476C232.544 107.881 217.7 97.9969 200.9 93.2415Z"
    />
  </svg>
);

export const BackIcon = () => (
  <Icon size={16}>
    <path d="M15 6l-6 6 6 6" />
  </Icon>
);

export const TickIcon = () => (
  <Icon size={16}>
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </Icon>
);

export const PersonIcon = () => (
  <Icon size={14}>
    <circle cx="12" cy="8" r="4" />
    <path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" />
  </Icon>
);

export const DownloadIcon = () => (
  <Icon size={16}>
    <path d="M12 4v11M7 10l5 5 5-5M5 20h14" />
  </Icon>
);

export const MicIcon = ({ size }: { size?: number }) => (
  <Icon size={size}>
    <path d="M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3z" />
    <path d="M19 11a7 7 0 0 1-14 0M12 18v3" />
  </Icon>
);

export const MicOffIcon = ({ size }: { size?: number }) => (
  <Icon size={size}>
    <path d="M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3z" />
    <path d="M19 11a7 7 0 0 1-14 0M12 18v3M3.5 3.5l17 17" />
  </Icon>
);

export const KeyboardIcon = ({ size }: { size?: number }) => (
  <Icon size={size}>
    <rect x="2.5" y="6" width="19" height="12" rx="2" />
    <path d="M6.5 10h.01M10.5 10h.01M14.5 10h.01M17.5 10h.01M7.5 14h9" />
  </Icon>
);

export const TranscriptIcon = ({ size }: { size?: number }) => (
  <Icon size={size}>
    <path d="M4 5h16v11H9.5L5 20v-4H4z" />
  </Icon>
);
