import React, { createContext, useContext, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Link, NavLink, Route, Routes, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { api } from './services/api.js';
import './styles.css';

const AuthContext = createContext(null);
const money = (value) => new Intl.NumberFormat('pt-PT', { style: 'currency', currency: 'EUR' }).format(value);

// Contexto partilhado que guarda a sessão do utilizador em todas as páginas.

// Guarda o utilizador autenticado e permite iniciar ou terminar a sessão.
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
  // Atualiza os dados exibidos no cabeçalho depois da edição do perfil.
  const updateUser = (updatedUser) => {
    const nextUser = { ...user, ...updatedUser };
    localStorage.setItem('artcoimbra-user', JSON.stringify(nextUser));
    setUser(nextUser);
  };
  return <AuthContext.Provider value={{ user, login, logout, updateUser }}>{children}</AuthContext.Provider>;
}
const useAuth = () => useContext(AuthContext);

// Protege páginas no frontend; a autorização real continua a ser validada pela API.
// Bloqueia páginas que exigem sessão ou um perfil específico.
function RequireAuth({ role, children }) {
  const { user } = useAuth();
  if (!user) return <main className="policy-page"><h1>Inicie sessão</h1><Link className="text-link" to="/entrar">Aceder à conta →</Link></main>;
  if (role && user.role !== role) return <main className="policy-page"><h1>Acesso restrito</h1><p>Esta página é reservada ao perfil indicado.</p></main>;
  return children;
}

// Cabeçalho partilhado por todas as páginas, com navegação e cesto.
function Header() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [cartCount, setCartCount] = useState(0);
  useEffect(() => {
    const update = () => setCartCount(JSON.parse(localStorage.getItem('artcoimbra-cart') || '[]').reduce((n, i) => n + i.quantity, 0));
    update();
    window.addEventListener('cart-change', update);
    return () => window.removeEventListener('cart-change', update);
  }, []);
  return <>
    <div className="announcement">Envio seguro em Portugal · Entrega preparada com cuidado</div>
    <header className="header">
      <Link className="brand" to="/" aria-label="ArtCoimbra, página inicial"><strong>ARTCOIMBRA</strong></Link>
      <nav aria-label="Navegação principal">
        <NavLink to="/catalogo" end>Todas as obras</NavLink>
        <NavLink to="/catalogo?categoria=Paisagem">Paisagens</NavLink>
        <NavLink to="/catalogo?categoria=Abstrato">Abstrato</NavLink>
        {user?.role === 'seller' && <NavLink to="/vendedor">Vendedor</NavLink>}
      </nav>
      <div className="header-actions">
        {user ? (
          <>
            <Link className="account-link" to={user.role === 'seller' ? '/vendedor' : '/conta'}>{user.name}</Link>
            <button className="logout-button" type="button" onClick={() => { logout(); navigate('/entrar'); }}>Sair</button>
          </>
        ) : <Link className="account-link" to="/entrar">Iniciar sessão</Link>}
        <Link className="bag-link" to="/cesto" aria-label={`Cesto com ${cartCount} artigos`}>
          Cesto <span>{String(cartCount).padStart(2, '0')}</span>
        </Link>
      </div>
    </header>
  </>;
}

// Cartão reutilizável que mostra uma obra, favorito e adição ao cesto.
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
  return <article className="art-card">
    <Link className="art-card-image" to={`/obra/${product.id}`}>
      <span className="art-badge">{product.stock > 0 ? 'Disponível' : 'Esgotada'}</span>
      <img src={product.image_url || '/artworks/mondego.svg'} alt={product.name} />
      <span className="quick-add" onClick={(event) => { event.preventEvent?.(); event.preventDefault(); addToCart(); }}>Adicionar ao cesto</span>
    </Link>
    <div className="art-card-content">
      <p>{product.category_name}</p>
      <div className="art-card-title">
        <h3><Link to={`/obra/${product.id}`}>{product.name}</Link></h3>
        <button className={favorite ? 'favorite active' : 'favorite'} onClick={toggleFavorite} aria-label="Adicionar aos favoritos">♡</button>
      </div>
      <div className="art-card-meta">
        <strong>{money(product.price)}</strong>
        <span>{product.rating_average ? `${Number(product.rating_average).toFixed(1)} ★ (${product.review_count})` : 'Novo'}</span>
      </div>
    </div>
  </article>;
}

// Página inicial com destaque, procura dinâmica e apresentação da loja.
function Home() {
  const [products, setProducts] = useState([]);
  useEffect(() => { api('/api/products').then((result) => setProducts(result.items || result)).catch(console.error); }, []);
  const featured = products[0];
  return <>
    <main>
      <section className="hero">
        <div className="hero-copy">
          <p className="eyebrow">Coleção Coimbra 2026</p>
          <h1>Arte para tornar cada espaço seu.</h1>
          <p>Obras originais inspiradas na luz, história e paisagens de Coimbra.</p>
          <Link className="hero-button" to="/catalogo">Ver coleção <span>→</span></Link>
        </div>
        <div className="hero-frame">
          <img src={featured?.image_url || '/artworks/obra-1.jpg'} alt={featured?.name || 'Obra em destaque'} />
          <div className="hero-caption"><span>{featured?.name || 'Luz sobre o Mondego'}</span><strong>{featured ? money(featured.price) : '89 €'}</strong></div>
        </div>
      </section>
      <section className="trust-bar" aria-label="Vantagens">
        <div><strong>Entrega cuidadosa</strong><span>Embalagem preparada para arte</span></div>
        <div><strong>Artistas independentes</strong><span>Cada peça tem uma história</span></div>
        <div><strong>Compra segura</strong><span>Dados protegidos e pagamento seguro</span></div>
      </section>
      <section className="collection-section">
        <div className="section-heading"><div><p className="eyebrow">Escolhas da semana</p><h2>Mais procuradas</h2></div><Link className="view-all" to="/catalogo">Ver todas <span>→</span></Link></div>
        <div className="art-grid">{products.filter((product) => product.category_name === 'Paisagem').slice(0, 8).map((product) => <ProductCard key={product.id} product={product} />)}</div>
      </section>
      <section className="story-section">
        <div className="story-image"><img src="/artworks/patio.svg" alt="Pátio inspirado em Coimbra" /></div>
        <div className="story-copy"><p className="eyebrow">Feito em Coimbra</p><h2>Uma cidade, vista por quem vive aqui.</h2><p>A ArtCoimbra nasce da vontade de aproximar a arte contemporânea dos espaços quotidianos. Escolhemos formas, cores e motivos com raízes locais.</p><Link className="text-link" to="/catalogo">Conhecer a coleção →</Link></div>
      </section>
      <section className="newsletter"><p className="eyebrow">Novidades ArtCoimbra</p><h2>Receba novas obras em primeira mão.</h2><form onSubmit={(event) => event.preventDefault()}><label className="sr-only" htmlFor="newsletter-email">Email</label><input id="newsletter-email" type="email" placeholder="O seu email" required /><button>Subscrever</button></form></section>
    </main>
  </>;
}

// Catálogo com pesquisa, categorias, ordenação, carregamento e paginação.
function Catalog() {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('recent');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchParams, setSearchParams] = useSearchParams();
  const category = searchParams.get('categoria') || '';
  const setCategory = (value) => {
    const next = new URLSearchParams(searchParams);
    if (value) next.set('categoria', value);
    else next.delete('categoria');
    setSearchParams(next);
  };
  useEffect(() => { api('/api/categories').then(setCategories).catch(console.error); }, []);
  useEffect(() => {
    setLoading(true);
    setError('');
    const params = new URLSearchParams();
    if (search) params.set('search', search);
    if (category) params.set('category', category);
    params.set('sort', sort);
    params.set('page', String(page));
    api(`/api/products?${params}`)
      .then((result) => { setProducts(result.items || []); setPagination(result.pagination || { page: 1, pages: 1, total: result.length || 0 }); })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [search, category, sort, page]);
  useEffect(() => { setPage(1); }, [search, category, sort]);
  return <main className="section"><p className="eyebrow">Coleção ArtCoimbra</p><h1>Obras disponíveis</h1>
    <div className="filters">
      <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Pesquisar uma obra..." />
      <select value={category} onChange={(e) => setCategory(e.target.value)}><option value="">Todas as categorias</option>{categories.map((item) => <option key={item.id} value={item.name}>{item.name}</option>)}</select>
    </div>
    <div className="catalog-controls">
      <p className="result-count">{pagination.total} obra(s) encontrada(s)</p>
      <select aria-label="Ordenar obras" value={sort} onChange={(e) => setSort(e.target.value)}><option value="recent">Mais recentes</option><option value="old">Mais antigas</option><option value="priceAsc">Preço: menor para maior</option><option value="priceDesc">Preço: maior para menor</option></select>
    </div>
    {loading && <p className="loading">A carregar obras...</p>}
    {error && <p className="error">{error}</p>}
    {!loading && !error && products.length === 0 && <p className="empty-state">Não existem obras para estes filtros.</p>}
    {!loading && <div className="grid">{products.map((product) => <ProductCard key={product.id} product={product} />)}</div>}
    {pagination.pages > 1 && <div className="pagination" aria-label="Paginação">{Array.from({ length: pagination.pages }, (_, index) => <button key={index + 1} className={page === index + 1 ? 'active' : ''} onClick={() => setPage(index + 1)}>{index + 1}</button>)}</div>}
  </main>;
}

// Página de detalhe com vendedor, stock, avaliações e comentário.
function ProductDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const [product, setProduct] = useState(null);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const load = () => {
    setLoading(true);
    setError('');
    api(`/api/products/${id}`).then(setProduct).catch((err) => setError(err.message)).finally(() => setLoading(false));
  };
  useEffect(load, [id]);
  if (loading) return <main className="section"><p className="loading">A carregar obra...</p></main>;
  if (error) return <main className="section"><p className="error">{error}</p><Link className="text-link" to="/catalogo">Voltar ao catálogo</Link></main>;
  if (!product) return <main className="section"><h1>Obra não encontrada</h1></main>;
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
    <div className="detail-info"><p className="eyebrow">{product.category_name}</p><h1>{product.name}</h1><p className="detail-price">{money(product.price)}</p><p>{product.description}</p><p className="seller-detail">Vendido por <strong>{product.seller_name}</strong></p><p><strong>{product.stock}</strong> unidade(s) disponível(is)</p><button className="primary-button" onClick={addToCart} disabled={product.stock < 1}>Adicionar ao cesto</button></div>
    <section className="reviews"><h2>Avaliações</h2>{product.reviews.length ? product.reviews.map((review) => <article key={review.id}><strong>{review.author}</strong><p className="stars">{'★'.repeat(review.rating)}{'☆'.repeat(5-review.rating)}</p><p>{review.comment}</p></article>) : <p>Ainda não há avaliações.</p>}
      {user && <form onSubmit={submitReview} className="review-form"><h3>Deixe a sua avaliação</h3><select value={rating} onChange={(e) => setRating(e.target.value)}><option value="5">5 — Excelente</option><option value="4">4 — Muito bom</option><option value="3">3 — Bom</option><option value="2">2 — Razoável</option><option value="1">1 — Fraco</option></select><textarea value={comment} onChange={(e) => setComment(e.target.value)} minLength="4" maxLength="600" required placeholder="Conte a sua experiência..." /><button className="primary-button">Publicar avaliação</button></form>}
    </section>
  </main>;
}

// Formulário de entrada ou criação de conta com escolha de perfil.
function AuthPage() {
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'buyer' });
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
    <fieldset className="role-selector">
      <legend>{mode === 'login' ? 'Entrar como' : 'Criar conta como'}</legend>
      <button type="button" className={form.role === 'buyer' ? 'selected' : ''} onClick={() => setForm({ ...form, role: 'buyer' })}>Comprador</button>
      <button type="button" className={form.role === 'seller' ? 'selected' : ''} onClick={() => setForm({ ...form, role: 'seller' })}>Vendedor</button>
    </fieldset>
    {mode === 'register' && <label>Nome<input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></label>}
    <label>Email<input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required /></label>
    <label>Palavra-passe<input type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required minLength={mode === 'register' ? 8 : 1} /></label>
    {error && <p className="error">{error}</p>}
    <button className="primary-button">{mode === 'login' ? 'Entrar' : 'Criar conta'}</button>
    <button type="button" className="link-button" onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setError(''); }}>{mode === 'login' ? 'Ainda não tenho conta' : 'Já tenho conta'}</button>
  </form></main>;
}

// Cesto persistente e checkout com endereço e confirmação da encomenda.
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

// Perfil básico do comprador e histórico das suas encomendas.
function AccountPage() {
  const { user, updateUser } = useAuth();
  const [orders, setOrders] = useState([]);
  const [editingProfile, setEditingProfile] = useState(false);
  const [profile, setProfile] = useState({ name: user?.name || '', email: user?.email || '' });
  const [profileMessage, setProfileMessage] = useState('');
  const [profileError, setProfileError] = useState('');
  useEffect(() => { if (user) api('/api/orders').then(setOrders).catch(console.error); }, [user]);
  useEffect(() => {
    if (user) api('/api/me').then((data) => setProfile({ name: data.name, email: data.email })).catch(console.error);
  }, [user]);
  if (!user) return <main className="section"><h1>Inicie sessão</h1><Link className="primary-button" to="/entrar">Entrar</Link></main>;
  const statusLabels = { pending: 'Pendente', sent: 'Enviada', delivered: 'Entregue' };
  const saveProfile = async (event) => {
    event.preventDefault();
    setProfileError('');
    setProfileMessage('');
    try {
      const updated = await api('/api/me', { method: 'PUT', body: JSON.stringify(profile) });
      setProfile({ name: updated.name, email: updated.email });
      updateUser(updated);
      setProfileMessage('Dados atualizados com sucesso.');
    } catch (error) { setProfileError(error.message); }
  };
  return <main className="section narrow">
    <p className="eyebrow">Conta de {user.name}</p><h1>Perfil e encomendas</h1>
    <button className="profile-edit-button" type="button" onClick={() => setEditingProfile((value) => !value)}>{editingProfile ? 'Fechar edição' : 'Editar dados pessoais'}</button>
    {editingProfile && <form className="profile-form" onSubmit={saveProfile}>
      <h2>Dados pessoais</h2>
      <label>Nome<input value={profile.name} onChange={(e) => setProfile({ ...profile, name: e.target.value })} minLength="2" required /></label>
      <label>Email<input type="email" value={profile.email} onChange={(e) => setProfile({ ...profile, email: e.target.value })} required /></label>
      {profileError && <p className="error">{profileError}</p>}
      {profileMessage && <p className="success">{profileMessage}</p>}
      <button className="primary-button">Guardar dados</button>
    </form>}
    <h2>As minhas encomendas</h2>{orders.length ? orders.map((order) => <article className="order-card" key={order.id}><div><strong>Encomenda #{order.id}</strong><span className={`status ${order.status}`}>{statusLabels[order.status]}</span></div><p>{new Date(order.created_at).toLocaleDateString('pt-PT')}</p>{order.items.map((item) => <p key={item.id}>{item.product_name} × {item.quantity} — {money(item.unit_price * item.quantity)}</p>)}<strong>Total: {money(order.total)}</strong></article>) : <p>Ainda não fez encomendas.</p>}
  </main>;
}

// Painel do vendedor para obras e estados das encomendas.
function SellerPage() {
  const { user, updateUser } = useAuth();
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [categories, setCategories] = useState([]);
  const [sellerProfile, setSellerProfile] = useState({ name: user?.name || '', email: user?.email || '' });
  const [sellerProfileMessage, setSellerProfileMessage] = useState('');
  const [sellerProfileError, setSellerProfileError] = useState('');
  const [editingProfile, setEditingProfile] = useState(false);
  const [imageFile, setImageFile] = useState(null);
  const [form, setForm] = useState({ name: '', description: '', price: '', stock: '', categoryId: '1', imageUrl: '/artworks/mondego.svg' });
  const [editing, setEditing] = useState(null);
  const load = () => {
    api('/api/products?limit=48').then((result) => setProducts(result.items || result));
    api('/api/orders').then(setOrders).catch(console.error);
  };
  useEffect(() => { api('/api/categories').then(setCategories); load(); }, []);
  useEffect(() => {
    if (user) api('/api/me').then((data) => setSellerProfile({ name: data.name, email: data.email })).catch(console.error);
  }, [user]);
  if (!user || user.role !== 'seller') return <main className="section"><h1>Acesso restrito</h1><p>Esta área é apenas para vendedores.</p></main>;
  const submit = async (event) => {
    event.preventEvent?.();
    event.preventDefault();
    try {
      let finalForm = form;
      if (imageFile) {
        const uploadData = new FormData();
        uploadData.append('image', imageFile);
        const uploaded = await api('/api/uploads/product-image', { method: 'POST', body: uploadData });
        finalForm = { ...form, imageUrl: uploaded.imageUrl };
      }
      if (editing) await api(`/api/products/${editing}`, { method: 'PUT', body: JSON.stringify(finalForm) });
      else await api('/api/products', { method: 'POST', body: JSON.stringify(finalForm) });
      setEditing(null); setImageFile(null); setForm({ name: '', description: '', price: '', stock: '', categoryId: '1', imageUrl: '/artworks/mondego.svg' }); load();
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
  // Guarda nome e email do vendedor através da mesma rota segura usada pelo comprador.
  const saveSellerProfile = async (event) => {
    event.preventDefault();
    setSellerProfileError('');
    setSellerProfileMessage('');
    try {
      const updated = await api('/api/me', { method: 'PUT', body: JSON.stringify(sellerProfile) });
      setSellerProfile({ name: updated.name, email: updated.email });
      updateUser(updated);
      setSellerProfileMessage('Dados atualizados com sucesso.');
    } catch (error) {
      setSellerProfileError(error.message);
    }
  };
  const labels = { pending: 'Pendente', sent: 'Enviada', delivered: 'Entregue' };
  return <main className="section seller"><p className="eyebrow">Área do vendedor</p><h1>Gerir a loja</h1>
    <button className="profile-edit-button" type="button" onClick={() => setEditingProfile((value) => !value)}>{editingProfile ? 'Fechar edição' : 'Editar dados pessoais'}</button>
    {editingProfile && <form className="profile-form seller-profile" onSubmit={saveSellerProfile}>
      <h2>Dados pessoais</h2>
      <label>Nome<input value={sellerProfile.name} onChange={(e) => setSellerProfile({ ...sellerProfile, name: e.target.value })} minLength="2" required /></label>
      <label>Email<input type="email" value={sellerProfile.email} onChange={(e) => setSellerProfile({ ...sellerProfile, email: e.target.value })} required /></label>
      {sellerProfileError && <p className="error">{sellerProfileError}</p>}
      {sellerProfileMessage && <p className="success">{sellerProfileMessage}</p>}
      <button className="primary-button">Guardar dados</button>
    </form>}
    <div className="seller-layout">
      <form className="seller-form" onSubmit={submit}>
        <h2>{editing ? 'Editar obra' : 'Adicionar obra'}</h2>
        <label>Nome<input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></label>
        <label>Descrição<textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} required /></label>
        <div className="form-row">
          <label>Preço €<input type="number" step="0.01" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} required /></label>
          <label>Stock<input type="number" value={form.stock} onChange={(e) => setForm({ ...form, stock: e.target.value })} required /></label>
        </div>
        <label>Categoria<select value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })}>{categories.map((c) => <option value={c.id} key={c.id}>{c.name}</option>)}</select></label>
        {/* Upload real: envia o ficheiro para o servidor com multer. */}
        <label>Adicionar imagem da obra
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => {
              const file = e.target.files?.[0] || null;
              setImageFile(file);
              if (file) setForm({ ...form, imageUrl: URL.createObjectURL(file) });
            }}
          />
        </label>
        {form.imageUrl && <img className="seller-image-preview" src={form.imageUrl} alt="Pré-visualização da obra" />}
        <button className="primary-button">{editing ? 'Guardar alterações' : 'Adicionar obra'}</button>
        {editing && <button type="button" className="link-button" onClick={() => { setEditing(null); setForm({ name: '', description: '', price: '', stock: '', categoryId: '1', imageUrl: '/artworks/mondego.svg' }); }}>Cancelar edição</button>}
      </form>
    <section><h2>Encomendas</h2>{orders.map((order) => <article className="order-card" key={order.id}><div><strong>Encomenda #{order.id}</strong><span className={`status ${order.status}`}>{labels[order.status]}</span></div>{order.items.map((item) => <p key={item.id}>{item.product_name} × {item.quantity}</p>)}<select value={order.status} onChange={(e) => updateStatus(order.id, e.target.value)}><option value="pending">Pendente</option><option value="sent">Enviada</option><option value="delivered">Entregue</option></select></article>)}</section></div>
    <section className="manage-products"><h2>Catálogo</h2><div className="grid">{products.map((product) => <article className="manage-card" key={product.id}><img src={product.image_url} alt="" /><div><strong>{product.name}</strong><p>{money(product.price)} · Stock: {product.stock}</p><button onClick={() => edit(product)}>Editar</button><button onClick={() => remove(product.id)}>Eliminar</button></div></article>)}</div></section>
  </main>;
}

// Páginas legais e informativas escolhidas pela rota.
function PolicyPage() {
  const { type } = useParams();
  const content = {
    sobre: ['Sobre a ArtCoimbra', 'A ArtCoimbra é uma loja académica de arte inspirada em Coimbra. O projeto demonstra uma aplicação completa de comércio eletrónico com catálogo, conta de utilizador, cesto e gestão de encomendas.'],
    termos: ['Termos e condições', 'Ao utilizar a ArtCoimbra, aceita utilizar a plataforma de forma lícita. Os preços, disponibilidade e características das obras são apresentados antes da confirmação da encomenda.'],
    privacidade: ['Privacidade', 'A ArtCoimbra utiliza os dados fornecidos apenas para criar contas, processar encomendas e melhorar a experiência de compra. Não vendemos dados pessoais a terceiros.'],
    devolucoes: ['Devoluções e entregas', 'Em caso de obra danificada ou diferente da encomendada, contacte-nos através do email indicado no rodapé. A comunicação deve ser feita imediatamente após a entrega, com fotografias do dano.'],
    responsabilidade: ['Termos de responsabilidade', 'Esta plataforma é um projeto académico e demonstra um processo de compra fictício. Os pagamentos não são processados e os dados de encomenda não devem ser considerados reais.'],
  };
  const page = content[type] || content.responsabilidade;
  return <main className="policy-page"><p className="eyebrow">Informação legal</p><h1>{page[0]}</h1><p>{page[1]}</p></main>;
}

// Componente principal que define todas as rotas da aplicação.
function App() {
  return <AuthProvider><BrowserRouter><Header /><Routes>
    <Route path="/" element={<Home />} />
    <Route path="/catalogo" element={<Catalog />} />
    <Route path="/obra/:id" element={<ProductDetail />} />
    <Route path="/entrar" element={<AuthPage />} />
    <Route path="/cesto" element={<CartPage />} />
    <Route path="/conta" element={<RequireAuth><AccountPage /></RequireAuth>} />
    <Route path="/vendedor" element={<RequireAuth role="seller"><SellerPage /></RequireAuth>} />
    <Route path="/informacao/:type" element={<PolicyPage />} />
    <Route path="*" element={<main className="policy-page"><p className="eyebrow">Erro 404</p><h1>Página não encontrada</h1><p>A página que procurava não existe ou foi movida.</p><Link className="text-link" to="/">Voltar à página inicial</Link></main>} />
  </Routes>
  <footer className="site-footer">
    <div className="footer-main">
      <div className="footer-brand"><strong>ARTCOIMBRA</strong><p>Arte contemporânea inspirada em Coimbra.</p></div>
      <div className="footer-column"><strong>Explorar</strong><Link to="/catalogo">Todas as obras</Link><Link to="/catalogo">Mais procuradas</Link><Link to="/informacao/devolucoes">Entrega e devoluções</Link></div>
      <div className="footer-column"><strong>Serviço</strong><Link to="/entrar">A minha conta</Link><Link to="/conta">As minhas encomendas</Link><Link to="/cesto">Cesto</Link></div>
      <div className="footer-column"><strong>Informação</strong><Link to="/informacao/sobre">Sobre a ArtCoimbra</Link><Link to="/informacao/privacidade">Privacidade</Link><Link to="/informacao/termos">Termos e condições</Link></div>
    </div>
    <div className="footer-bottom"><span>© 2026 ArtCoimbra. Projeto académico.</span><div><Link to="/informacao/termos">Termos</Link><Link to="/informacao/privacidade">Privacidade</Link><Link to="/informacao/responsabilidade">Responsabilidade</Link></div></div>
  </footer>
  </BrowserRouter></AuthProvider>;
}

createRoot(document.getElementById('root')).render(<App />);
