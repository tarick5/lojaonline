import React, { createContext, useContext, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Link, NavLink, Route, Routes, useNavigate, useParams } from 'react-router-dom';
import './styles.css';

const AuthContext = createContext(null);
const api = async (path, options = {}) => {
  const token = localStorage.getItem('artcoimbra-token');
  const response = await fetch(path, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });
  if (response.status === 204) return null;
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'Erro de comunicação.');
  return data;
};
const money = (value) => new Intl.NumberFormat('pt-PT', { style: 'currency', currency: 'EUR' }).format(value);

function AuthProvider({ children }) {
  const [user, setUser] = useState(() => JSON.parse(localStorage.getItem('artcoimbra-user') || 'null'));
  const login = (token, nextUser) => {
    localStorage.setItem('artcoimbra-token', token);
    localStorage.setItem('artcoimbra-user', JSON.stringify(nextUser));
    setUser(nextUser);
  };
  const logout = () => {
    localStorage.removeItem('artcoimbra-token');
    localStorage.removeItem('artcoimbra-user');
    setUser(null);
  };
  return <AuthContext.Provider value={{ user, login, logout }}>{children}</AuthContext.Provider>;
}
const useAuth = () => useContext(AuthContext);

function Header() {
  const { user, logout } = useAuth();
  const [cartCount, setCartCount] = useState(0);
  useEffect(() => {
    const update = () => setCartCount(JSON.parse(localStorage.getItem('artcoimbra-cart') || '[]').reduce((n, i) => n + i.quantity, 0));
    update();
    window.addEventListener('cart-change', update);
    return () => window.removeEventListener('cart-change', update);
  }, []);
  return <header className="header">
    <Link className="brand" to="/"><span>AC</span><strong>ArtCoimbra</strong></Link>
    <nav>
      <NavLink to="/catalogo">Obras</NavLink>
      {user && <NavLink to="/conta">As minhas encomendas</NavLink>}
      {user?.role === 'seller' && <NavLink to="/vendedor">Área do vendedor</NavLink>}
    </nav>
    <div className="header-actions">
      {user ? <button className="text-button" onClick={logout}>Sair</button> : <Link to="/entrar">Entrar</Link>}
      <Link className="cart-link" to="/cesto" aria-label="Cesto">Cesto <b>{cartCount}</b></Link>
    </div>
  </header>;
}

function ProductCard({ product }) {
  const { user } = useAuth();
  const [favorite, setFavorite] = useState(false);
  useEffect(() => {
    if (user) api('/api/favorites').then((items) => setFavorite(items.some((item) => item.id === product.id))).catch(() => {});
  }, [user, product.id]);
  const toggleFavorite = async () => {
    if (!user) { window.location.href = '/entrar'; return; }
    try { const result = await api(`/api/favorites/${product.id}`, { method: 'PUT' }); setFavorite(result.favorite); }
    catch (error) { alert(error.message); }
  };
  const addToCart = () => {
    const cart = JSON.parse(localStorage.getItem('artcoimbra-cart') || '[]');
    const found = cart.find((item) => item.id === product.id);
    if (found) found.quantity = Math.min(found.quantity + 1, product.stock);
    else cart.push({ id: product.id, name: product.name, price: product.price, imageUrl: product.image_url, stock: product.stock, quantity: 1 });
    localStorage.setItem('artcoimbra-cart', JSON.stringify(cart));
    window.dispatchEvent(new Event('cart-change'));
  };
  return <article className="card">
    <Link className="card-image" to={`/obra/${product.id}`}>
      <img src={product.image_url || '/artworks/mondego.svg'} alt={product.name} />
    </Link>
    <div className="card-content">
      <div className="card-top"><span>{product.category_name}</span><button className={favorite ? 'favorite active' : 'favorite'} onClick={toggleFavorite} aria-label="Favorito">♥</button></div>
      <h3><Link to={`/obra/${product.id}`}>{product.name}</Link></h3>
      <p>{product.rating_average ? `${Number(product.rating_average).toFixed(1)} ★ · ${product.review_count} avaliação(ões)` : 'Sem avaliações'}</p>
      <div className="card-bottom"><strong>{money(product.price)}</strong><button className="small-button" onClick={addToCart} disabled={product.stock < 1}>{product.stock < 1 ? 'Esgotada' : 'Adicionar'}</button></div>
    </div>
  </article>;
}

function Home() {
  const [products, setProducts] = useState([]);
  useEffect(() => { api('/api/products').then(setProducts).catch(console.error); }, []);
  return <>
    <section className="hero">
      <div><p className="eyebrow">Arte portuguesa contemporânea</p><h1>Transforme o seu espaço com arte que conta histórias.</h1><p>Obras originais de inspiração coimbrã, feitas para permanecer.</p><Link className="primary-button" to="/catalogo">Explorar a coleção</Link></div>
      <div className="hero-art"><img src="/artworks/mondego.svg" alt="Obra Luz sobre o Mondego" /></div>
    </section>
    <section className="section"><div className="section-heading"><div><p className="eyebrow">Seleção da semana</p><h2>Obras em destaque</h2></div><Link to="/catalogo">Ver todas →</Link></div><div className="grid">{products.slice(0, 4).map((product) => <ProductCard key={product.id} product={product} />)}</div></section>
  </>;
}

function Catalog() {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  useEffect(() => { api('/api/categories').then(setCategories).catch(console.error); }, []);
  useEffect(() => {
    const params = new URLSearchParams();
    if (search) params.set('search', search);
    if (category) params.set('category', category);
    api(`/api/products?${params}`).then(setProducts).catch(console.error);
  }, [search, category]);
  return <main className="section"><p className="eyebrow">Coleção ArtCoimbra</p><h1>Obras disponíveis</h1>
    <div className="filters"><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Pesquisar uma obra..." /><select value={category} onChange={(e) => setCategory(e.target.value)}><option value="">Todas as categorias</option>{categories.map((item) => <option key={item.id} value={item.name}>{item.name}</option>)}</select></div>
    <p className="result-count">{products.length} obra(s) encontrada(s)</p>
    <div className="grid">{products.map((product) => <ProductCard key={product.id} product={product} />)}</div>
  </main>;
}

function ProductDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const [product, setProduct] = useState(null);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const load = () => api(`/api/products/${id}`).then(setProduct).catch(console.error);
  useEffect(load, [id]);
  if (!product) return <main className="section">A carregar...</main>;
  const addToCart = () => {
    const cart = JSON.parse(localStorage.getItem('artcoimbra-cart') || '[]');
    const found = cart.find((item) => item.id === product.id);
    if (found) found.quantity = Math.min(found.quantity + 1, product.stock);
    else cart.push({ id: product.id, name: product.name, price: product.price, imageUrl: product.image_url, stock: product.stock, quantity: 1 });
    localStorage.setItem('artcoimbra-cart', JSON.stringify(cart)); window.dispatchEvent(new Event('cart-change'));
  };
  const submitReview = async (event) => {
    event.preventDefault();
    if (!user) { window.location.href = '/entrar'; return; }
    try { await api(`/api/products/${id}/reviews`, { method: 'POST', body: JSON.stringify({ rating, comment }) }); setComment(''); load(); }
    catch (error) { alert(error.message); }
  };
  return <main className="detail">
    <div className="detail-image"><img src={product.image_url || '/artworks/mondego.svg'} alt={product.name} /></div>
    <div className="detail-info"><p className="eyebrow">{product.category_name}</p><h1>{product.name}</h1><p className="detail-price">{money(product.price)}</p><p>{product.description}</p><p><strong>{product.stock}</strong> unidade(s) disponível(is)</p><button className="primary-button" onClick={addToCart} disabled={product.stock < 1}>Adicionar ao cesto</button></div>
    <section className="reviews"><h2>Avaliações</h2>{product.reviews.length ? product.reviews.map((review) => <article key={review.id}><strong>{review.author}</strong><p className="stars">{'★'.repeat(review.rating)}{'☆'.repeat(5-review.rating)}</p><p>{review.comment}</p></article>) : <p>Ainda não há avaliações.</p>}
      {user && <form onSubmit={submitReview} className="review-form"><h3>Deixe a sua avaliação</h3><select value={rating} onChange={(e) => setRating(e.target.value)}><option value="5">5 — Excelente</option><option value="4">4 — Muito bom</option><option value="3">3 — Bom</option><option value="2">2 — Razoável</option><option value="1">1 — Fraco</option></select><textarea value={comment} onChange={(e) => setComment(e.target.value)} minLength="4" maxLength="600" required placeholder="Conte a sua experiência..." /><button className="primary-button">Publicar avaliação</button></form>}
    </section>
  </main>;
}

function AuthPage() {
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const { login } = useAuth();
  const navigate = useNavigate();
  const submit = async (event) => {
    event.preventDefault();
    setError('');
    try {
      const path = mode === 'login' ? '/api/auth/login' : '/api/auth/register';
      const result = await api(path, { method: 'POST', body: JSON.stringify(form) });
      login(result.token, result.user);
      navigate(result.user.role === 'seller' ? '/vendedor' : '/catalogo');
    } catch (err) { setError(err.message); }
  };
  return <main className="auth-page"><form className="auth-card" onSubmit={submit}>
    <p className="eyebrow">ArtCoimbra</p><h1>{mode === 'login' ? 'Bem-vindo' : 'Criar conta'}</h1>
    {mode === 'register' && <label>Nome<input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></label>}
    <label>Email<input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required /></label>
    <label>Palavra-passe<input type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required minLength={mode === 'register' ? 8 : 1} /></label>
    {error && <p className="error">{error}</p>}
    <button className="primary-button">{mode === 'login' ? 'Entrar' : 'Criar conta'}</button>
    <button type="button" className="link-button" onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setError(''); }}>{mode === 'login' ? 'Ainda não tenho conta' : 'Já tenho conta'}</button>
  </form></main>;
}

function CartPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [cart, setCart] = useState(() => JSON.parse(localStorage.getItem('artcoimbra-cart') || '[]'));
  const [address, setAddress] = useState({ address: '', city: '', postalCode: '' });
  const [message, setMessage] = useState('');
  const saveCart = (next) => {
    setCart(next);
    localStorage.setItem('artcoimbra-cart', JSON.stringify(next));
    window.dispatchEvent(new Event('cart-change'));
  };
  const changeQuantity = (id, quantity) => saveCart(cart.map((item) => item.id === id ? { ...item, quantity: Math.max(1, Math.min(quantity, item.stock)) } : item));
  const total = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const checkout = async (event) => {
    event.preventEvent?.();
    event.preventDefault();
    if (!user) { navigate('/entrar'); return; }
    try {
      await api('/api/orders', { method: 'POST', body: JSON.stringify({ ...address, items: cart.map((item) => ({ productId: item.id, quantity: item.quantity })) }) });
      saveCart([]); setMessage('Encomenda criada com sucesso!');
    } catch (err) { setMessage(err.message); }
  };
  if (!cart.length) return <main className="section narrow"><p className="eyebrow">Cesto</p><h1>{message || 'O seu cesto está vazio.'}</h1><Link className="primary-button" to="/catalogo">Ver obras</Link></main>;
  return <main className="section cart-page"><div><p className="eyebrow">Cesto</p><h1>As suas obras</h1>{cart.map((item) => <article className="cart-row" key={item.id}>
    <img src={item.imageUrl} alt={item.name} /><div><strong>{item.name}</strong><span>{money(item.price)}</span></div><input type="number" min="1" max={item.stock} value={item.quantity} onChange={(e) => changeQuantity(item.id, Number(e.target.value))} /><button className="text-button" onClick={() => saveCart(cart.filter((i) => i.id !== item.id))}>Remover</button>
  </article>)}</div>
  <aside className="checkout"><h2>Resumo</h2><p><span>Subtotal</span><strong>{money(total)}</strong></p><form onSubmit={checkout}><label>Morada<input value={address.address} onChange={(e) => setAddress({ ...address, address: e.target.value })} required /></label><label>Cidade<input value={address.city} onChange={(e) => setAddress({ ...address, city: e.target.value })} required /></label><label>Código postal<input value={address.postalCode} onChange={(e) => setAddress({ ...address, postalCode: e.target.value })} required /></label>{message && <p className="error">{message}</p>}<button className="primary-button">{user ? 'Confirmar encomenda' : 'Entrar para encomendar'}</button></form></aside></main>;
}

function AccountPage() {
  const { user } = useAuth();
  const [orders, setOrders] = useState([]);
  useEffect(() => { if (user) api('/api/orders').then(setOrders).catch(console.error); }, [user]);
  if (!user) return <main className="section"><h1>Inicie sessão</h1><Link className="primary-button" to="/entrar">Entrar</Link></main>;
  const statusLabels = { pending: 'Pendente', sent: 'Enviada', delivered: 'Entregue' };
  return <main className="section narrow"><p className="eyebrow">Conta de {user.name}</p><h1>As minhas encomendas</h1>{orders.length ? orders.map((order) => <article className="order-card" key={order.id}><div><strong>Encomenda #{order.id}</strong><span className={`status ${order.status}`}>{statusLabels[order.status]}</span></div><p>{new Date(order.created_at).toLocaleDateString('pt-PT')}</p>{order.items.map((item) => <p key={item.id}>{item.product_name} × {item.quantity} — {money(item.unit_price * item.quantity)}</p>)}<strong>Total: {money(order.total)}</strong></article>) : <p>Ainda não fez encomendas.</p>}</main>;
}

function SellerPage() {
  const { user } = useAuth();
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [categories, setCategories] = useState([]);
  const [form, setForm] = useState({ name: '', description: '', price: '', stock: '', categoryId: '1', imageUrl: '/artworks/mondego.svg' });
  const [editing, setEditing] = useState(null);
  const load = () => {
    api('/api/products').then(setProducts);
    api('/api/orders').then(setOrders).catch(console.error);
  };
  useEffect(() => { api('/api/categories').then(setCategories); load(); }, []);
  if (!user || user.role !== 'seller') return <main className="section"><h1>Acesso restrito</h1><p>Esta área é apenas para vendedores.</p></main>;
  const submit = async (event) => {
    event.preventEvent?.();
    event.preventDefault();
    try {
      if (editing) await api(`/api/products/${editing}`, { method: 'PUT', body: JSON.stringify(form) });
      else await api('/api/products', { method: 'POST', body: JSON.stringify(form) });
      setEditing(null); setForm({ name: '', description: '', price: '', stock: '', categoryId: '1', imageUrl: '/artworks/mondego.svg' }); load();
    } catch (error) { alert(error.message); }
  };
  const edit = (product) => {
    setEditing(product.id);
    setForm({ name: product.name, description: product.description, price: product.price, stock: product.stock, categoryId: String(product.category_id), imageUrl: product.image_url });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const remove = async (id) => {
    if (!confirm('Eliminar esta obra?')) return;
    await api(`/api/products/${id}`, { method: 'DELETE' }); load();
  };
  const updateStatus = async (id, status) => {
    await api(`/api/orders/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) }); load();
  };
  const labels = { pending: 'Pendente', sent: 'Enviada', delivered: 'Entregue' };
  return <main className="section seller"><p className="eyebrow">Área do vendedor</p><h1>Gerir a loja</h1>
    <div className="seller-layout"><form className="seller-form" onSubmit={submit}><h2>{editing ? 'Editar obra' : 'Adicionar obra'}</h2><label>Nome<input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></label><label>Descrição<textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} required /></label><div className="form-row"><label>Preço €<input type="number" step="0.01" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} required /></label><label>Stock<input type="number" value={form.stock} onChange={(e) => setForm({ ...form, stock: e.target.value })} required /></label></div><label>Categoria<select value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })}>{categories.map((c) => <option value={c.id} key={c.id}>{c.name}</option>)}</select></label><button className="primary-button">{editing ? 'Guardar alterações' : 'Adicionar obra'}</button>{editing && <button type="button" className="link-button" onClick={() => { setEditing(null); setForm({ name: '', description: '', price: '', stock: '', categoryId: '1', imageUrl: '/artworks/mondego.svg' }); }}>Cancelar edição</button>}</form>
    <section><h2>Encomendas</h2>{orders.map((order) => <article className="order-card" key={order.id}><div><strong>Encomenda #{order.id}</strong><span className={`status ${order.status}`}>{labels[order.status]}</span></div>{order.items.map((item) => <p key={item.id}>{item.product_name} × {item.quantity}</p>)}<select value={order.status} onChange={(e) => updateStatus(order.id, e.target.value)}><option value="pending">Pendente</option><option value="sent">Enviada</option><option value="delivered">Entregue</option></select></article>)}</section></div>
    <section className="manage-products"><h2>Catálogo</h2><div className="grid">{products.map((product) => <article className="manage-card" key={product.id}><img src={product.image_url} alt="" /><div><strong>{product.name}</strong><p>{money(product.price)} · Stock: {product.stock}</p><button onClick={() => edit(product)}>Editar</button><button onClick={() => remove(product.id)}>Eliminar</button></div></article>)}</div></section>
  </main>;
}

function App() {
  return <AuthProvider><BrowserRouter><Header /><Routes>
    <Route path="/" element={<Home />} />
    <Route path="/catalogo" element={<Catalog />} />
    <Route path="/obra/:id" element={<ProductDetail />} />
    <Route path="/entrar" element={<AuthPage />} />
    <Route path="/cesto" element={<CartPage />} />
    <Route path="/conta" element={<AccountPage />} />
    <Route path="/vendedor" element={<SellerPage />} />
  </Routes><footer><strong>ArtCoimbra</strong><span>Arte portuguesa contemporânea · Coimbra</span></footer></BrowserRouter></AuthProvider>;
}

createRoot(document.getElementById('root')).render(<App />);
