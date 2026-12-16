type UserValues = {
  username?: string | null;
  email?: string;
  name?: string;
  company?: string | null;
  tax_id?: string | null;
  phone?: string | null;
  address?: string | null;
  role?: string;
};

type Category = { id: number; name: string };

export default function UserFields({ user = {}, categories, selected = [] }: { user?: UserValues; categories: Category[]; selected?: number[] }) {
  return (
    <div className="grid-2">
      <label>
        Usuario de acceso
        <input name="username" minLength={3} maxLength={254} autoCapitalize="none" autoCorrect="off" spellCheck={false} defaultValue={user.username ?? ""} />
        <span className="hint">
          Con él entra el cliente. Puede ser su correo electrónico; si lo dejas vacío, se usa el correo. Si no, letras, números,
          punto, guion o guion bajo, sin espacios.
        </span>
      </label>
      <label>
        Correo electrónico *
        <input name="email" type="email" required maxLength={254} defaultValue={user.email ?? ""} />
        <span className="hint">Aquí recibe el PDF de sus pedidos. También puede usarlo para entrar.</span>
      </label>
      <label>Nombre de contacto *<input name="name" required maxLength={160} defaultValue={user.name ?? ""} /></label>
      <label>Empresa<input name="company" maxLength={160} defaultValue={user.company ?? ""} /></label>
      <label>NIF / CIF<input name="tax_id" maxLength={40} defaultValue={user.tax_id ?? ""} /></label>
      <label>Teléfono<input name="phone" type="tel" maxLength={40} defaultValue={user.phone ?? ""} /></label>
      <label>
        Rol
        <select name="role" defaultValue={user.role ?? "client"}>
          <option value="client">Cliente</option>
          <option value="viewer">Cliente + consulta de todos los pedidos</option>
          <option value="admin">Administrador</option>
        </select>
      </label>
      <label className="span-2">Dirección de entrega<textarea name="address" rows={2} maxLength={1000} defaultValue={user.address ?? ""} /></label>
      <fieldset className="span-2 categories-field">
        <legend>Productos que puede ver</legend>
        {categories.map((c) => (
          <label key={c.id} className="check">
            <input type="checkbox" name="categories" value={c.id} defaultChecked={selected.includes(c.id)} />
            {c.name}
          </label>
        ))}
        <span className="hint">El cliente solo verá y podrá pedir los productos de las categorías marcadas. Los administradores ven todas.</span>
      </fieldset>
    </div>
  );
}
