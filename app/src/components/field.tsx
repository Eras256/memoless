import { cloneElement, isValidElement, type ReactElement, type ReactNode } from "react";

/** A form field: its name, the input, and a line on what goes there and where to find it. */
export default function Field({
  id,
  label,
  hint,
  children,
}: {
  id: string;
  label: string;
  hint: ReactNode;
  children: ReactElement<{ id?: string; "aria-describedby"?: string }>;
}) {
  const hintId = `${id}-hint`;
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {isValidElement(children) ? cloneElement(children, { id, "aria-describedby": hintId }) : children}
      <p className="hint" id={hintId}>
        {hint}
      </p>
    </div>
  );
}
