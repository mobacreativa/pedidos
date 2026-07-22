"use client";

import { FormEvent, useMemo, useState } from "react";

type Product = {
  id: number;
  name: string;
  description: string;
  price: number;
  category: string;
  emoji: string;
  color: string;
  popular?: boolean;
};

const products: Product[] = [
  { id: 1, name: "Burger Clásica", description: "Ternera, cheddar, lechuga, tomate y salsa de la casa", price: 10.9, category: "Hamburguesas", emoji: "🍔", color: "coral", popular: true },
  { id: 2, name: "Burger Trufada", description: "Ternera, provolone, cebolla crujiente y mayonesa de trufa", price: 13.5, category: "Hamburguesas", emoji: "🍔", color: "amber" },
  { id: 3, name: "Pizza Burrata", description: "Tomate, mozzarella, burrata, pesto y tomates cherry", price: 14.9, category: "Pizzas", emoji: "🍕", color: "pink", popular: true },
  { id: 4, name: "Pizza Diavola", description: "Tomate, mozzarella, salami picante y miel de chili", price: 13.9, category: "Pizzas", emoji: "🍕", color: "red" },
  { id: 5, name: "Tacos de pollo", description: "Pollo especiado, aguacate, pico de gallo y lima", price: 11.5, category: "Tacos", emoji: "🌮", color: "green" },
  { id: 6, name: "Tacos veggie", description: "Heura, maíz, col morada, guacamole y cilantro", price: 10.9, category: "Tacos", emoji: "🌮", color: "lime" },
  { id: 7, name: "Ensalada César", description: "Pollo, parmesano, picatostes y salsa César", price: 9.9, category: "Ensaladas", emoji: "🥗", color: "mint" },
  { id: 8, name: "Cheesecake", description: "Tarta cremosa de queso con frutos rojos", price: 5.5, category: "Postres", emoji: "🍰", color: "purple", popular: true },
  { id: 9, name: "Limonada casera", description: "Limón recién exprimido, hierbabuena y hielo", price: 3.5, category: "Bebidas", emoji: "🍋", color: "yellow" },
];

const categories = ["Todo", "Hamburguesas", "Pizzas", "Tacos", "Ensaladas", "Postres", "Bebidas"];
const categoryIcons: Record<string, string> = { Todo: "✦", Hamburguesas: "🍔", Pizzas: "🍕", Tacos: "🌮", Ensaladas: "🥗", Postres: "🍰", Bebidas: "🥤" };

const money = new Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR" });

export default function Home() {
  const [category, setCategory] = useState("Todo");
  const [query, setQuery] = useState("");
  const [cart, setCart] = useState<Record<number, number>>({ 1: 1, 8: 1 });
  const [cartOpen, setCartOpen] = useState(false);
  const [checkout, setCheckout] = useState(false);
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState("");

  const filtered = products.filter((product) => {
    const inCategory = category === "Todo" || product.category === category;
    const matchesQuery = product.name.toLowerCase().includes(query.toLowerCase());
    return inCategory && matchesQuery;
  });
  const items = products.filter((product) => cart[product.id]).map((product) => ({ ...product, quantity: cart[product.id] }));
  const count = Object.values(cart).reduce((sum, quantity) => sum + quantity, 0);
  const subtotal = useMemo(() => items.reduce((sum, item) => sum + item.price * item.quantity, 0), [items]);
  const delivery = subtotal >= 25 ? 0 : 1.9;

  function changeQuantity(id: number, amount: number) {
    setCart((current) => {
      const next = Math.max(0, (current[id] || 0) + amount);
      const updated = { ...current, [id]: next };
      if (!next) delete updated[id];
      return updated;
    });
  }

  async function submitOrder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSending(true);
    setMessage("");
    const data = new FormData(event.currentTarget);
    try {
      const response = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerName: data.get("name"), phone: data.get("phone"), address: data.get("address"), notes: data.get("notes"),
          items: items.map(({ id, name, price, quantity }) => ({ productId: id, name, unitPrice: price, quantity })),
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "No se pudo crear el pedido");
      setCart({});
      setCheckout(false);
      setMessage(`¡Pedido ${result.orderNumber} confirmado! Lo prepararemos enseguida.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Ha ocurrido un error");
    } finally { setSending(false); }
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <a className="brand" href="#inicio" aria-label="Pedido Fácil, inicio"><span className="brand-mark">P</span><span>Pedido <b>Fácil</b></span></a>
        <label className="search"><span>⌕</span><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="¿Qué te apetece hoy?" aria-label="Buscar platos" /></label>
        <div className="delivery-pill"><span>⌖</span><div><small>Enviar a</small><strong>Mi dirección⌄</strong></div></div>
        <button className="cart-button" onClick={() => setCartOpen(true)} aria-label={`Abrir carrito, ${count} productos`}><span>🛍</span><b>{count}</b></button>
      </header>

      <main id="inicio" className="main-grid">
        <section className="content">
          <div className="hero">
            <div><span className="eyebrow">TU COMIDA FAVORITA</span><h1>Pedir rico nunca<br/>fue tan <em>fácil.</em></h1><p>Elige, pide y disfruta. Nosotros nos encargamos del resto.</p><a href="#carta" className="hero-cta">Ver la carta <span>↓</span></a></div>
            <div className="hero-art" aria-hidden="true"><span className="spark one">✦</span><span className="spark two">✦</span><div className="plate"><span>🍔</span></div><div className="rating">★ <b>4,9</b><small>+2.000 reseñas</small></div></div>
          </div>

          <section id="carta" className="menu-section">
            <div className="section-heading"><div><span className="eyebrow">NUESTRA CARTA</span><h2>¿Qué te apetece?</h2></div><span className="results">{filtered.length} platos</span></div>
            <div className="categories" role="tablist" aria-label="Categorías">
              {categories.map((item) => <button key={item} role="tab" aria-selected={category === item} className={category === item ? "active" : ""} onClick={() => setCategory(item)}><span>{categoryIcons[item]}</span>{item}</button>)}
            </div>
            <div className="product-grid">
              {filtered.map((product) => <article className="product-card" key={product.id}>
                <div className={`product-visual ${product.color}`}><span>{product.emoji}</span>{product.popular && <b className="popular">Favorito</b>}</div>
                <div className="product-info"><span className="product-category">{product.category}</span><h3>{product.name}</h3><p>{product.description}</p><div className="product-footer"><strong>{money.format(product.price)}</strong>{cart[product.id] ? <div className="stepper"><button onClick={() => changeQuantity(product.id, -1)} aria-label={`Quitar ${product.name}`}>−</button><b>{cart[product.id]}</b><button onClick={() => changeQuantity(product.id, 1)} aria-label={`Añadir ${product.name}`}>+</button></div> : <button className="add-button" onClick={() => changeQuantity(product.id, 1)} aria-label={`Añadir ${product.name}`}>+</button>}</div></div>
              </article>)}
              {!filtered.length && <p className="empty-results">No encontramos ese plato. Prueba con otra búsqueda.</p>}
            </div>
          </section>
        </section>

        <aside className={`cart-panel ${cartOpen ? "open" : ""}`} aria-label="Tu pedido">
          <div className="cart-head"><div><span className="eyebrow">TU PEDIDO</span><h2>Mi cesta <small>{count}</small></h2></div><button className="close-cart" onClick={() => setCartOpen(false)} aria-label="Cerrar carrito">×</button></div>
          {items.length ? <>
            <div className="cart-items">{items.map((item) => <div className="cart-item" key={item.id}><div className={`mini-visual ${item.color}`}>{item.emoji}</div><div className="cart-copy"><h3>{item.name}</h3><span>{money.format(item.price)}</span><div className="stepper small"><button onClick={() => changeQuantity(item.id, -1)}>−</button><b>{item.quantity}</b><button onClick={() => changeQuantity(item.id, 1)}>+</button></div></div><strong>{money.format(item.price * item.quantity)}</strong></div>)}</div>
            <div className="delivery-progress"><div><span>🛵</span><p>{delivery ? <>Te faltan <b>{money.format(25 - subtotal)}</b> para envío gratis</> : <b>¡Tienes envío gratis!</b>}</p></div><div className="progress"><i style={{ width: `${Math.min(100, subtotal / 25 * 100)}%` }} /></div></div>
            <div className="totals"><p><span>Subtotal</span><b>{money.format(subtotal)}</b></p><p><span>Envío</span><b className={delivery ? "" : "free"}>{delivery ? money.format(delivery) : "Gratis"}</b></p><p className="total"><span>Total</span><strong>{money.format(subtotal + delivery)}</strong></p></div>
            {!checkout ? <button className="checkout-button" onClick={() => setCheckout(true)}>Continuar pedido <span>→</span></button> : <form className="checkout-form" onSubmit={submitOrder}><h3>Datos de entrega</h3><input name="name" required placeholder="Nombre y apellidos" /><input name="phone" required placeholder="Teléfono" inputMode="tel" /><input name="address" required placeholder="Dirección completa" /><textarea name="notes" placeholder="Notas para el pedido (opcional)" /><button className="checkout-button" disabled={sending}>{sending ? "Confirmando…" : "Confirmar pedido"}</button></form>}
            <small className="secure">▣ Pago seguro · Pedido protegido</small>
          </> : <div className="empty-cart"><span>🛍</span><h3>Tu cesta está vacía</h3><p>Añade algo rico de la carta para empezar.</p></div>}
          {message && <div className={`notice ${message.startsWith("¡") ? "success" : "error"}`} role="status">{message}</div>}
        </aside>
      </main>
      {cartOpen && <button className="scrim" onClick={() => setCartOpen(false)} aria-label="Cerrar carrito" />}
      {count > 0 && <button className="mobile-cart" onClick={() => setCartOpen(true)}><span>Ver mi pedido · {count} {count === 1 ? "producto" : "productos"}</span><b>{money.format(subtotal + delivery)}</b></button>}
    </div>
  );
}
