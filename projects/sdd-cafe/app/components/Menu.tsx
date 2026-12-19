import { CATEGORIES, listProducts } from '@/lib/products'

export default function Menu() {
  const products = listProducts()
  const groups = CATEGORIES.map((category) => ({
    category,
    items: products.filter((p) => p.category === category),
  })).filter((g) => g.items.length > 0)

  return (
    <section id="menu" className="card">
      <h2>菜單</h2>
      {groups.map((g) => (
        <div key={g.category} className="menu-group">
          <h3>{g.category}</h3>
          <ul>
            {g.items.map((p) => (
              <li key={p.id}>
                <div>
                  <b>{p.name}</b>
                  {p.description && <small>{p.description}</small>}
                </div>
                <span className="price">NT$ {p.price}</span>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  )
}
