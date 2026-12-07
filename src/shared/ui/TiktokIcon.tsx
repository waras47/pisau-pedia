interface TiktokIconProps {
  size?: number;
  className?: string;
}

/** TikTok logo mark (lucide-react has none), sized and coloured like a lucide icon. */
export function TiktokIcon({ size = 24, className }: TiktokIconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M16.6 5.82A4.28 4.28 0 0 1 15.54 3h-3.09v12.4a2.59 2.59 0 0 1-2.59 2.5 2.59 2.59 0 0 1-2.59-2.59 2.59 2.59 0 0 1 3.34-2.48V9.68a5.69 5.69 0 0 0-.75-.05A5.68 5.68 0 0 0 4.18 15.3 5.68 5.68 0 0 0 9.86 21a5.68 5.68 0 0 0 5.68-5.68V9.01a7.34 7.34 0 0 0 4.28 1.37V7.3a4.28 4.28 0 0 1-3.22-1.48z" />
    </svg>
  );
}
