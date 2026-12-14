const SIZES = {
  default: 'px-3 py-1 text-[20px]',
  small: 'px-2.5 py-0.5 text-base leading-6',
} as const;

interface DuplicateCheckButtonProps {
  label: string;
  pending: boolean;
  disabled: boolean;
  onClick: () => void;
  size?: keyof typeof SIZES;
}

export default function DuplicateCheckButton({
  label,
  pending,
  disabled,
  onClick,
  size = 'default',
}: DuplicateCheckButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-busy={pending}
      disabled={disabled}
      onClick={onClick}
      className={`shrink-0 rounded-[20px] bg-brown-dark text-white focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-brown-dark enabled:cursor-pointer disabled:cursor-not-allowed disabled:bg-brown-muted ${SIZES[size]}`}
    >
      {pending ? '확인 중' : '중복확인'}
    </button>
  );
}
