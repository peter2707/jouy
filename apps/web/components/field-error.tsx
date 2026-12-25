'use client';

import { useText } from './choices-provider';

/** Shows a problem in the visitor's language. */
export function FieldError({ id, message }: { id: string; message?: string }) {
  const { tMessage } = useText();
  return (
    <span id={id} role="alert" style={{ color: '#b00020' }}>
      {message && tMessage(message)}
    </span>
  );
}
