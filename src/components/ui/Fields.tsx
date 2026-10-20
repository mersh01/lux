import type { InputHTMLAttributes, SelectHTMLAttributes, TextareaHTMLAttributes } from "react";
import { uploadImage } from "@/lib/api";

const fieldClass =
  "mt-1.5 h-11 w-full min-w-0 max-w-full rounded-md border border-line bg-surface px-3 text-sm text-ink outline-none transition-colors placeholder:text-muted focus:border-primary";

export function Field({
  label,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  return (
    <label className="block min-w-0 text-sm font-medium text-ink">
      {label}
      <input className={fieldClass} {...props} />
    </label>
  );
}

export function SelectField({
  label,
  children,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement> & { label: string }) {
  return (
    <label className="block min-w-0 text-sm font-medium text-ink">
      {label}
      <select className={fieldClass} {...props}>
        {children}
      </select>
    </label>
  );
}

export function TextAreaField({
  label,
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string }) {
  return (
    <label className="block min-w-0 text-sm font-medium text-ink">
      {label}
      <textarea className={`${fieldClass} h-24 py-2`} {...props} />
    </label>
  );
}

export function ImageField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (url: string) => void;
}) {
  const uploaded = value.startsWith("data:");
  return (
    <div className="min-w-0 max-w-full space-y-2 overflow-hidden">
      <Field
        label={label}
        value={uploaded ? "" : value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={uploaded ? "Photo uploaded" : "https://… or upload"}
      />
      <input
        type="file"
        accept="image/*"
        className="block w-full max-w-full text-sm text-muted file:mr-3 file:rounded-md file:border-0 file:bg-primary-soft file:px-3 file:py-2 file:text-sm file:font-semibold file:text-ink"
        onChange={async (event) => {
          const file = event.target.files?.[0];
          if (!file) return;
          const result = await uploadImage(file);
          onChange(result.url);
        }}
      />
      {value ? <img src={value} alt="" className="aspect-[16/10] max-h-36 w-full rounded-md object-cover" /> : null}
    </div>
  );
}

export function FormError({ message }: { message?: string | null }) {
  if (!message) return null;
  return <p className="text-sm text-badge">{message}</p>;
}
