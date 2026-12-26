import type { ReactNode } from 'react';
import { FieldError } from './field-error';

/** A labelled form control. The control's id must match `name`. */
export function Field(props: {
  label: string;
  name: string;
  hint?: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div className="field">
      <label htmlFor={props.name}>{props.label}</label>
      {props.hint && <small className="muted small">{props.hint}</small>}
      {props.children}
      <FieldError id={`${props.name}-error`} message={props.error} />
    </div>
  );
}
