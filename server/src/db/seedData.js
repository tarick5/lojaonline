import bcrypt from 'bcryptjs';

// Insere contas, categorias, obras, uma encomenda e uma avaliação de demonstração.
export function seedDatabase(db) {
  const insertUser = db.prepare(`
    INSERT INTO users (name, email, password_hash, role)
    VALUES (@name, @email, @passwordHash, @role)
  `);
  const insertCategory = db.prepare('INSERT INTO categories (name) VALUES (?)');
  const insertProduct = db.prepare(`
    INSERT INTO products (seller_id, category_id, name, description, price, stock, image_url)
    VALUES (@sellerId, @categoryId, @name, @description, @price, @stock, @imageUrl)
  `);

  const addSeed = db.transaction(() => {
    insertUser.run({
      name: 'Atelier ArtCoimbra',
      email: 'vendedor@artcoimbra.pt',
      passwordHash: bcrypt.hashSync('ArteCoimbra2026!', 10),
      role: 'seller',
    });
    insertUser.run({
      name: 'Leonor Martins',
      email: 'cliente@artcoimbra.pt',
      passwordHash: bcrypt.hashSync('Cliente2026!', 10),
      role: 'buyer',
    });

    const categoryIds = new Map();
    for (const category of ['Paisagem', 'Abstrato', 'Azulejaria', 'Botânico']) {
      const result = insertCategory.run(category);
      categoryIds.set(category, Number(result.lastInsertRowid));
    }

    const products = [
      {
        name: 'Luz sobre o Mondego', category: 'Paisagem', price: 89,
        stock: 3, imageUrl: '/artworks/obra-1.jpg',
        description: 'Uma interpretação serena do Mondego ao fim da tarde, com camadas de azul, areia e dourado. Acrílico sobre tela, 40 × 50 cm.',
      },
      {
        name: 'Pátio das Laranjeiras', category: 'Paisagem', price: 125,
        stock: 2, imageUrl: '/artworks/obra-2.jpg',
        description: 'Pátio imaginado no coração de Coimbra, onde a luz atravessa folhas e azulejos. Técnica mista sobre tela, 50 × 60 cm.',
      },
      {
        name: 'Azul de Coimbra', category: 'Azulejaria', price: 74,
        stock: 4, imageUrl: '/artworks/obra-3.jpg',
        description: 'Composição contemporânea inspirada nos azulejos tradicionais da cidade. Acrílico e folha metálica sobre madeira, 30 × 40 cm.',
      },
      {
        name: 'Jardim em Silêncio', category: 'Botânico', price: 96,
        stock: 2, imageUrl: '/artworks/obra-4.jpg',
        description: 'Folhagem delicada em tons de verde-azeitona e terracota, pintada à mão para trazer calma a qualquer espaço. Óleo sobre tela, 40 × 40 cm.',
      },
      {
        name: 'Formas em Terracota', category: 'Abstrato', price: 110,
        stock: 1, imageUrl: '/artworks/obra-5.jpg',
        description: 'Formas orgânicas e textura marcada, numa paleta quente inspirada na arquitetura de Coimbra. Acrílico sobre tela, 50 × 50 cm.',
      },
      {
        name: 'Margem Dourada', category: 'Paisagem', price: 135,
        stock: 2, imageUrl: '/artworks/obra-6.jpg',
        description: 'O encontro entre a cidade e o rio traduzido em pinceladas tranquilas e detalhes dourados. Acrílico sobre tela, 60 × 40 cm.',
      },
      {
        name: 'Azulejo da Saudade', category: 'Azulejaria', price: 68,
        stock: 5, imageUrl: '/artworks/obra-7.jpg',
        description: 'Peça decorativa única, feita à mão, com desenho geométrico inspirado nos padrões portugueses. Acrílico sobre painel, 30 × 30 cm.',
      },
      {
        name: 'Folhas ao Sol', category: 'Botânico', price: 82,
        stock: 3, imageUrl: '/artworks/obra-1.jpg',
        description: 'Estudo botânico luminoso com pincelada leve e cores naturais. Guache sobre papel de algodão, 30 × 40 cm.',
      },
      {
        name: 'Manhã sobre a Serra', category: 'Paisagem', price: 118,
        stock: 3, imageUrl: '/artworks/paisagem-1.jpg',
        description: 'Neblina suave atravessando serras verdes ao amanhecer. Pintura contemporânea sobre tela, 50 × 70 cm.',
      },
      {
        name: 'Rio Entre Vilas', category: 'Paisagem', price: 142,
        stock: 2, imageUrl: '/artworks/paisagem-2.jpg',
        description: 'Casa junto ao rio numa composição serena de verde e azul. Técnica mista sobre tela, 60 × 80 cm.',
      },
      {
        name: 'Colinas de Outono', category: 'Paisagem', price: 105,
        stock: 4, imageUrl: '/artworks/paisagem-3.jpg',
        description: 'Horizonte dourado inspirado nas paisagens do interior de Portugal. Acrílico sobre tela, 40 × 60 cm.',
      },
      {
        name: 'Vale Desperta', category: 'Paisagem', price: 128,
        stock: 2, imageUrl: '/artworks/paisagem-4.jpg',
        description: 'Vale iluminado por uma manhã tranquila, com pinceladas largas e luminosas. Acrílico sobre tela, 50 × 70 cm.',
      },
      {
        name: 'Noite na Cidade', category: 'Paisagem', price: 98,
        stock: 3, imageUrl: '/artworks/paisagem-5.jpg',
        description: 'Silhuetas urbanas refletidas numa noite azul profunda. Técnica mista sobre tela, 40 × 50 cm.',
      },
      {
        name: 'Lago Esmeralda', category: 'Paisagem', price: 132,
        stock: 2, imageUrl: '/artworks/paisagem-6.jpg',
        description: 'Paisagem aquática em tons esmeralda, evocando silêncio e distância. Óleo sobre tela, 60 × 60 cm.',
      },
      {
        name: 'Estrada do Monte', category: 'Paisagem', price: 115,
        stock: 4, imageUrl: '/artworks/paisagem-7.jpg',
        description: 'Caminho de terra a atravessar montanhas sob uma luz quente. Acrílico sobre tela, 50 × 60 cm.',
      },
      {
        name: 'Horizonte Azul', category: 'Paisagem', price: 149,
        stock: 1, imageUrl: '/artworks/paisagem-8.jpg',
        description: 'Mar e céu fundidos num horizonte amplo e contemplativo. Óleo sobre tela, 70 × 100 cm.',
      },
    ];

    for (const product of products) {
      insertProduct.run({
        sellerId: 1,
        categoryId: categoryIds.get(product.category),
        name: product.name,
        description: product.description,
        price: product.price,
        stock: product.stock,
        imageUrl: product.imageUrl,
      });
    }

    // Uma encomenda de demonstração permite mostrar o histórico e a área do vendedor.
    const order = db.prepare(`
      INSERT INTO orders (buyer_id, address, city, postal_code, total, status)
      VALUES (2, 'Rua das Flores, 18', 'Coimbra', '3000-200', 89, 'delivered')
    `).run();
    db.prepare(`
      INSERT INTO order_items (order_id, product_id, seller_id, product_name, unit_price, quantity)
      VALUES (?, 1, 1, 'Luz sobre o Mondego', 89, 1)
    `).run(Number(order.lastInsertRowid));
    db.prepare(`
      INSERT INTO reviews (buyer_id, product_id, rating, comment)
      VALUES (2, 1, 5, 'As cores são ainda mais bonitas ao vivo. Adorei a peça!')
    `).run();
  });

  addSeed();
}
