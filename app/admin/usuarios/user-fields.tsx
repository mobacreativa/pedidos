type UserValues = {
  email?: string;
  name?: string;
  company?: string | null;
  tax_id?: string | null;
  phone?: string | null;
  address?: string | null;
  role?: string;
};

export default function UserFields({ user = {} }: { user?: UserValues }) {
  return (
    <div className="grid-2">
      <label>Nombre de contacto *<input name="name" required maxLength={160} defaultValue={user.name ?? ""} /></label>
      <label>Correo (usuario de acceso) *<input name="email" type="email" required maxLength={254} defaultValue={user.email ?? ""} /></label>
      <label>Empresa<input name="company" maxLength={160} defaultValue={user.company ?? ""} /></label>
      <label>NIF / CIF<input name="tax_id" maxLength={40} defaultValue={user.tax_id ?? ""} /></label>
      <label>Teléfono<input name="phone" type="tel" maxLength={40} defaultValue={user.phone ?? ""} /></label>
      <label>
        Rol
        <select name="role" defaultValue={user.role ?? "client"}>
          <option value="client">Cliente</option>
          <option value="admin">Administrador</option>
        </select>
      </label>
      <label className="span-2">Dirección de entrega<textarea name="address" rows={2} maxLength={1000} defaultValue={user.address ?? ""} /></label>
    </div>
  );
}
