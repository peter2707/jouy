import type { ReactNode } from 'react';
import { FieldError } from './field-error';

export const fullWidth = { display: 'block', width: '100%', boxSizing: 'border-box' } as const;

/** A labelled form control. The control's id must match `name`. */
export function Field(props: {
  label: string;
  name: string;
  hint?: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div>
      <label htmlFor={props.name}>{props.label}</label>
      {props.hint && <small style={{ display: 'block' }}>{props.hint}</small>}
      {props.children}
      <FieldError id={`${props.name}-error`} message={props.error} />
    </div>
  );
}
