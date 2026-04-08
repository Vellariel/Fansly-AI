import React from 'react'

export interface IconProps {
  size?: number
  color?: string
  className?: string
  style?: React.CSSProperties
}

// Base icon component
const IconBase: React.FC<IconProps & { children: React.ReactNode; viewBox?: string }> = ({
  size = 16,
  color = 'currentColor',
  className,
  style,
  children,
  viewBox = '0 0 24 24',
}) => (
  <svg
    width={size}
    height={size}
    viewBox={viewBox}
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    style={{ flexShrink: 0, ...style }}
  >
    {children}
  </svg>
)

// Play icon
export const PlayIcon: React.FC<IconProps> = (props) => (
  <IconBase {...props}>
    <path
      d="M8 5v14l11-7z"
      fill={props.color || 'currentColor'}
    />
  </IconBase>
)

// Stop icon
export const StopIcon: React.FC<IconProps> = (props) => (
  <IconBase {...props}>
    <rect
      x="6"
      y="6"
      width="12"
      height="12"
      rx="2"
      fill={props.color || 'currentColor'}
    />
  </IconBase>
)

// Settings icon
export const SettingsIcon: React.FC<IconProps> = (props) => (
  <IconBase {...props}>
    <path
      d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"
      stroke={props.color || 'currentColor'}
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <circle
      cx="12"
      cy="12"
      r="3"
      stroke={props.color || 'currentColor'}
      strokeWidth="2"
    />
  </IconBase>
)

// Plus icon
export const PlusIcon: React.FC<IconProps> = (props) => (
  <IconBase {...props}>
    <line
      x1="12"
      y1="5"
      x2="12"
      y2="19"
      stroke={props.color || 'currentColor'}
      strokeWidth="2"
      strokeLinecap="round"
    />
    <line
      x1="5"
      y1="12"
      x2="19"
      y2="12"
      stroke={props.color || 'currentColor'}
      strokeWidth="2"
      strokeLinecap="round"
    />
  </IconBase>
)

// Trash icon
export const TrashIcon: React.FC<IconProps> = (props) => (
  <IconBase {...props}>
    <path
      d="M3 6h18m-2 0v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"
      stroke={props.color || 'currentColor'}
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </IconBase>
)

// File text icon
export const FileTextIcon: React.FC<IconProps> = (props) => (
  <IconBase {...props}>
    <path
      d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"
      stroke={props.color || 'currentColor'}
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M14 2v6h6M16 13H8M16 17H8M10 9H8"
      stroke={props.color || 'currentColor'}
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </IconBase>
)

// User icon
export const UserIcon: React.FC<IconProps> = (props) => (
  <IconBase {...props}>
    <path
      d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"
      stroke={props.color || 'currentColor'}
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <circle
      cx="12"
      cy="7"
      r="4"
      stroke={props.color || 'currentColor'}
      strokeWidth="2"
    />
  </IconBase>
)

// CPU icon
export const CpuIcon: React.FC<IconProps> = (props) => (
  <IconBase {...props}>
    <rect
      x="4"
      y="4"
      width="16"
      height="16"
      rx="2"
      stroke={props.color || 'currentColor'}
      strokeWidth="2"
    />
    <rect
      x="9"
      y="9"
      width="6"
      height="6"
      stroke={props.color || 'currentColor'}
      strokeWidth="2"
    />
    <line
      x1="9"
      y1="1"
      x2="9"
      y2="4"
      stroke={props.color || 'currentColor'}
      strokeWidth="2"
    />
    <line
      x1="15"
      y1="1"
      x2="15"
      y2="4"
      stroke={props.color || 'currentColor'}
      strokeWidth="2"
    />
    <line
      x1="9"
      y1="20"
      x2="9"
      y2="23"
      stroke={props.color || 'currentColor'}
      strokeWidth="2"
    />
    <line
      x1="15"
      y1="20"
      x2="15"
      y2="23"
      stroke={props.color || 'currentColor'}
      strokeWidth="2"
    />
    <line
      x1="20"
      y1="9"
      x2="23"
      y2="9"
      stroke={props.color || 'currentColor'}
      strokeWidth="2"
    />
    <line
      x1="20"
      y1="14"
      x2="23"
      y2="14"
      stroke={props.color || 'currentColor'}
      strokeWidth="2"
    />
    <line
      x1="1"
      y1="9"
      x2="4"
      y2="9"
      stroke={props.color || 'currentColor'}
      strokeWidth="2"
    />
    <line
      x1="1"
      y1="14"
      x2="4"
      y2="14"
      stroke={props.color || 'currentColor'}
      strokeWidth="2"
    />
  </IconBase>
)

// More vertical icon (3 dots)
export const MoreVerticalIcon: React.FC<IconProps> = (props) => (
  <IconBase {...props}>
    <circle
      cx="12"
      cy="12"
      r="1"
      fill={props.color || 'currentColor'}
    />
    <circle
      cx="12"
      cy="5"
      r="1"
      fill={props.color || 'currentColor'}
    />
    <circle
      cx="12"
      cy="19"
      r="1"
      fill={props.color || 'currentColor'}
    />
  </IconBase>
)

// Activity icon
export const ActivityIcon: React.FC<IconProps> = (props) => (
  <IconBase {...props}>
    <path
      d="M22 12h-4l-3 9L9 3l-3 9H2"
      stroke={props.color || 'currentColor'}
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </IconBase>
)

// Check circle icon
export const CheckCircleIcon: React.FC<IconProps> = (props) => (
  <IconBase {...props}>
    <path
      d="M22 11.08V12a10 10 0 1 1-5.93-9.14"
      stroke={props.color || 'currentColor'}
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M22 4L12 14.01l-3-3"
      stroke={props.color || 'currentColor'}
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </IconBase>
)

// X circle icon
export const XCircleIcon: React.FC<IconProps> = (props) => (
  <IconBase {...props}>
    <circle
      cx="12"
      cy="12"
      r="10"
      stroke={props.color || 'currentColor'}
      strokeWidth="2"
    />
    <line
      x1="15"
      y1="9"
      x2="9"
      y2="15"
      stroke={props.color || 'currentColor'}
      strokeWidth="2"
    />
    <line
      x1="9"
      y1="9"
      x2="15"
      y2="15"
      stroke={props.color || 'currentColor'}
      strokeWidth="2"
    />
  </IconBase>
)

// Clock icon
export const ClockIcon: React.FC<IconProps> = (props) => (
  <IconBase {...props}>
    <circle
      cx="12"
      cy="12"
      r="10"
      stroke={props.color || 'currentColor'}
      strokeWidth="2"
    />
    <path
      d="M12 6v6l4 2"
      stroke={props.color || 'currentColor'}
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </IconBase>
)

// App Logo - Minimalist Durov-style design
// Combines AI brain concept with chat automation through geometric shapes
export const AppLogo: React.FC<IconProps & { detailed?: boolean }> = ({ detailed = false, ...props }) => (
  <IconBase {...props} viewBox="0 0 32 32">
    {detailed ? (
      // Detailed version for larger sizes
      <>
        {/* Outer circle - represents comprehensive AI system */}
        <circle
          cx="16"
          cy="16"
          r="14"
          fill="none"
          stroke={props.color || 'currentColor'}
          strokeWidth="1.5"
          opacity="0.3"
        />
        
        {/* Central neural network nodes */}
        <circle cx="16" cy="8" r="2" fill={props.color || 'currentColor'} />
        <circle cx="10" cy="16" r="2" fill={props.color || 'currentColor'} />
        <circle cx="22" cy="16" r="2" fill={props.color || 'currentColor'} />
        <circle cx="13" cy="24" r="2" fill={props.color || 'currentColor'} />
        <circle cx="19" cy="24" r="2" fill={props.color || 'currentColor'} />
        
        {/* Connection lines - neural network paths */}
        <path
          d="M16 10L14 14L18 14L16 10Z"
          fill={props.color || 'currentColor'}
          opacity="0.7"
        />
        <line x1="12" y1="16" x2="20" y2="16" stroke={props.color || 'currentColor'} strokeWidth="1.5" opacity="0.7" />
        <line x1="14" y1="18" x2="18" y2="18" stroke={props.color || 'currentColor'} strokeWidth="1.5" opacity="0.7" />
        <line x1="15" y1="22" x2="17" y2="22" stroke={props.color || 'currentColor'} strokeWidth="1.5" opacity="0.7" />
        
        {/* Central core - processing unit */}
        <circle cx="16" cy="16" r="3" fill={props.color || 'currentColor'} opacity="0.9" />
        <circle cx="16" cy="16" r="1.5" fill="white" />
      </>
    ) : (
      // Simplified version for smaller sizes
      <>
        {/* Main geometric shape - simplified brain/AI concept */}
        <circle
          cx="16"
          cy="16"
          r="12"
          fill="none"
          stroke={props.color || 'currentColor'}
          strokeWidth="2"
          opacity="0.2"
        />
        
        {/* Core nodes pattern */}
        <circle cx="16" cy="9" r="2.5" fill={props.color || 'currentColor'} />
        <circle cx="11" cy="16" r="2.5" fill={props.color || 'currentColor'} opacity="0.8" />
        <circle cx="21" cy="16" r="2.5" fill={props.color || 'currentColor'} opacity="0.8" />
        <circle cx="16" cy="23" r="2.5" fill={props.color || 'currentColor'} opacity="0.6" />
        
        {/* Central processor */}
        <circle cx="16" cy="16" r="3.5" fill={props.color || 'currentColor'} />
        <circle cx="16" cy="16" r="1.8" fill="white" />
      </>
    )}
  </IconBase>
)

// Simplified logo mark for very small sizes
export const AppLogoMark: React.FC<IconProps> = (props) => (
  <IconBase {...props} viewBox="0 0 24 24">
    <circle cx="12" cy="12" r="10" fill={props.color || 'currentColor'} opacity="0.1" />
    <circle cx="12" cy="6" r="2" fill={props.color || 'currentColor'} />
    <circle cx="6" cy="12" r="2" fill={props.color || 'currentColor'} opacity="0.7" />
    <circle cx="18" cy="12" r="2" fill={props.color || 'currentColor'} opacity="0.7" />
    <circle cx="12" cy="18" r="2" fill={props.color || 'currentColor'} opacity="0.5" />
    <circle cx="12" cy="12" r="3" fill={props.color || 'currentColor'} />
    <circle cx="12" cy="12" r="1.2" fill="white" />
  </IconBase>
)

// Sun icon for light theme
export const SunIcon: React.FC<IconProps> = (props) => (
  <IconBase {...props}>
    <circle
      cx="12"
      cy="12"
      r="5"
      stroke={props.color || 'currentColor'}
      strokeWidth="2"
      fill="none"
    />
    <line
      x1="12"
      y1="1"
      x2="12"
      y2="3"
      stroke={props.color || 'currentColor'}
      strokeWidth="2"
      strokeLinecap="round"
    />
    <line
      x1="12"
      y1="21"
      x2="12"
      y2="23"
      stroke={props.color || 'currentColor'}
      strokeWidth="2"
      strokeLinecap="round"
    />
    <line
      x1="4.22"
      y1="4.22"
      x2="5.64"
      y2="5.64"
      stroke={props.color || 'currentColor'}
      strokeWidth="2"
      strokeLinecap="round"
    />
    <line
      x1="18.36"
      y1="18.36"
      x2="19.78"
      y2="19.78"
      stroke={props.color || 'currentColor'}
      strokeWidth="2"
      strokeLinecap="round"
    />
    <line
      x1="1"
      y1="12"
      x2="3"
      y2="12"
      stroke={props.color || 'currentColor'}
      strokeWidth="2"
      strokeLinecap="round"
    />
    <line
      x1="21"
      y1="12"
      x2="23"
      y2="12"
      stroke={props.color || 'currentColor'}
      strokeWidth="2"
      strokeLinecap="round"
    />
    <line
      x1="4.22"
      y1="19.78"
      x2="5.64"
      y2="18.36"
      stroke={props.color || 'currentColor'}
      strokeWidth="2"
      strokeLinecap="round"
    />
    <line
      x1="18.36"
      y1="5.64"
      x2="19.78"
      y2="4.22"
      stroke={props.color || 'currentColor'}
      strokeWidth="2"
      strokeLinecap="round"
    />
  </IconBase>
)

// Moon icon for dark theme
export const MoonIcon: React.FC<IconProps> = (props) => (
  <IconBase {...props}>
    <path
      d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"
      fill={props.color || 'currentColor'}
    />
  </IconBase>
)

// Upload icon
export const UploadIcon: React.FC<IconProps> = (props) => (
  <IconBase {...props}>
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" stroke={props.color || 'currentColor'} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M7 10l5-5 5 5" stroke={props.color || 'currentColor'} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M12 15V5" stroke={props.color || 'currentColor'} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
  </IconBase>
)

// Download icon
export const DownloadIcon: React.FC<IconProps> = (props) => (
  <IconBase {...props}>
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" stroke={props.color || 'currentColor'} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M7 10l5 5 5-5" stroke={props.color || 'currentColor'} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M12 15V3" stroke={props.color || 'currentColor'} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
  </IconBase>
)

// Arrow Left icon
export const ArrowLeftIcon: React.FC<IconProps> = (props) => (
  <IconBase {...props}>
    <path d="M19 12H5M12 19l-7-7 7-7" stroke={props.color || 'currentColor'} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
  </IconBase>
)

// Alert Circle icon (for warnings/errors)
export const AlertCircleIcon: React.FC<IconProps> = (props) => (
  <IconBase {...props}>
    <circle cx="12" cy="12" r="10" stroke={props.color || 'currentColor'} strokeWidth="2" fill="none" />
    <line x1="12" y1="8" x2="12" y2="12" stroke={props.color || 'currentColor'} strokeWidth="2" strokeLinecap="round" />
    <circle cx="12" cy="16" r="1" fill={props.color || 'currentColor'} />
  </IconBase>
)

// Info icon
export const InfoIcon: React.FC<IconProps> = (props) => (
  <IconBase {...props}>
    <circle cx="12" cy="12" r="10" stroke={props.color || 'currentColor'} strokeWidth="2" fill="none" />
    <line x1="12" y1="16" x2="12" y2="12" stroke={props.color || 'currentColor'} strokeWidth="2" strokeLinecap="round" />
    <circle cx="12" cy="8" r="1" fill={props.color || 'currentColor'} />
  </IconBase>
)

// Monitor icon (for browser/Dolphin)
export const MonitorIcon: React.FC<IconProps> = (props) => (
  <IconBase {...props}>
    <rect x="2" y="3" width="20" height="14" rx="2" stroke={props.color || 'currentColor'} strokeWidth="2" fill="none" />
    <line x1="8" y1="21" x2="16" y2="21" stroke={props.color || 'currentColor'} strokeWidth="2" strokeLinecap="round" />
    <line x1="12" y1="17" x2="12" y2="21" stroke={props.color || 'currentColor'} strokeWidth="2" strokeLinecap="round" />
  </IconBase>
)

// Lock icon (for login/auth)
export const LockIcon: React.FC<IconProps> = (props) => (
  <IconBase {...props}>
    <rect x="3" y="11" width="18" height="11" rx="2" stroke={props.color || 'currentColor'} strokeWidth="2" fill="none" />
    <path d="M7 11V7a5 5 0 0 1 10 0v4" stroke={props.color || 'currentColor'} strokeWidth="2" strokeLinecap="round" />
  </IconBase>
)

// Users icon (for lists/groups)
export const UsersIcon: React.FC<IconProps> = (props) => (
  <IconBase {...props}>
    <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" stroke={props.color || 'currentColor'} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    <circle cx="9" cy="7" r="4" stroke={props.color || 'currentColor'} strokeWidth="2" fill="none" />
    <path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" stroke={props.color || 'currentColor'} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
  </IconBase>
)

// List icon (alternative for lists)
export const ListIcon: React.FC<IconProps> = (props) => (
  <IconBase {...props}>
    <line x1="8" y1="6" x2="21" y2="6" stroke={props.color || 'currentColor'} strokeWidth="2" strokeLinecap="round" />
    <line x1="8" y1="12" x2="21" y2="12" stroke={props.color || 'currentColor'} strokeWidth="2" strokeLinecap="round" />
    <line x1="8" y1="18" x2="21" y2="18" stroke={props.color || 'currentColor'} strokeWidth="2" strokeLinecap="round" />
    <line x1="3" y1="6" x2="3.01" y2="6" stroke={props.color || 'currentColor'} strokeWidth="2" strokeLinecap="round" />
    <line x1="3" y1="12" x2="3.01" y2="12" stroke={props.color || 'currentColor'} strokeWidth="2" strokeLinecap="round" />
    <line x1="3" y1="18" x2="3.01" y2="18" stroke={props.color || 'currentColor'} strokeWidth="2" strokeLinecap="round" />
  </IconBase>
)

// Arrow Right icon (for next button)
export const ArrowRightIcon: React.FC<IconProps> = (props) => (
  <IconBase {...props}>
    <path d="M5 12h14M12 5l7 7-7 7" stroke={props.color || 'currentColor'} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
  </IconBase>
)

// Check icon (for complete button)
export const CheckIcon: React.FC<IconProps> = (props) => (
  <IconBase {...props}>
    <path d="M20 6L9 17l-5-5" stroke={props.color || 'currentColor'} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
  </IconBase>
)