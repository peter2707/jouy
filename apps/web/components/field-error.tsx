export function FieldError({ id, message }: { id: string; message?: string }) {
  return (
    <span id={id} role="alert" style={{ color: '#b00020' }}>
      {message}
    </span>
  );
}
