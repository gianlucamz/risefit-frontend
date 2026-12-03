import type { ProdutoAPI } from "@/services/api";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000";

export type CategoriaId =
  | "roupas"
  | "suplementos"
  | "acessorios"
  | "calcados"
  | "bolsas";

export type CategoriaBanco =
  | "ROUPAS"
  | "SUPLEMENTOS"
  | "ACESSORIOS"
  | "CALCADOS"
  | "BOLSAS_E_MOCHILAS";

export type Produto = {
  id: number;
  nome: string;
  descricao?: string | null;
  preco: number;
  estoque?: number;
  categoria: CategoriaId;
  imagem?: string;
  detalhe?: string;
};

export const categorias: {
  id: CategoriaId;
  rotulo: string;
  valorBanco: CategoriaBanco;
}[] = [
    { id: "roupas", rotulo: "Roupas", valorBanco: "ROUPAS" },
    { id: "suplementos", rotulo: "Suplementos", valorBanco: "SUPLEMENTOS" },
    { id: "acessorios", rotulo: "Acessórios", valorBanco: "ACESSORIOS" },
    { id: "calcados", rotulo: "Calçados", valorBanco: "CALCADOS" },
    {
      id: "bolsas",
      rotulo: "Bolsas e mochilas",
      valorBanco: "BOLSAS_E_MOCHILAS",
    },
  ];

const BANCO_PARA_CATEGORIA: Record<string, CategoriaId> = {
  ROUPAS: "roupas",
  SUPLEMENTOS: "suplementos",
  ACESSORIOS: "acessorios",
  CALCADOS: "calcados",
  BOLSAS_E_MOCHILAS: "bolsas",
  roupas: "roupas",
  suplementos: "suplementos",
  acessorios: "acessorios",
  calcados: "calcados",
  bolsas: "bolsas",
};

export function categoriaIdParaBanco(id: CategoriaId): CategoriaBanco {
  return (
    categorias.find((c) => c.id === id)?.valorBanco ?? "ACESSORIOS"
  );
}

export function categoriaBancoParaId(
  valor?: string | null,
): CategoriaId | null {
  if (!valor) return null;
  const chave = valor.trim();
  return BANCO_PARA_CATEGORIA[chave] ?? BANCO_PARA_CATEGORIA[chave.toUpperCase()] ?? null;
}

export const produtos: Produto[] = [
  {
    id: 1,
    nome: "Coqueteleira 3 Whey Top Taste - 600Ml Preta - Body Action",
    preco: 21.07,
    categoria: "acessorios",
    detalhe: "600 ml • Preta",
    imagem: "/design/produto-coqueteleira.png",
  },
  {
    id: 2,
    nome: "Camiseta Masculina Dry Fit Camisa Ultra Leve Manga Curta",
    preco: 29.9,
    categoria: "roupas",
    detalhe: "Tamanho M • Preta",
    imagem: "/design/produto-camiseta.png",
  },
  {
    id: 3,
    nome: "Kit 2x Whey Pro 1kg (2kg Total) — Whey Protein Concentrado Max Titanium",
    preco: 192.06,
    categoria: "suplementos",
    detalhe: "2 potes de 1kg • Chocolate",
    imagem: "/design/produto-whey.png",
  },
  {
    id: 4,
    nome: "Creatina Em Gummies Growth Supplements 90 Gomas Gummy Melancia",
    preco: 109.9,
    categoria: "suplementos",
    detalhe: "90 gomas • Melancia",
    imagem: "/design/produto-creatina.png",
  },
];

export const maisVendidosIds = [1, 2, 3, 4];
export const novidadesIds = [1, 2, 3, 4];

export function produtoPorId(id: number) {
  return produtos.find((p) => p.id === id);
}

function resolverUrlImagem(url?: string | null): string | undefined {
  const limpa = url?.trim();
  if (!limpa) return undefined;

  if (
    limpa.startsWith("http://") ||
    limpa.startsWith("https://") ||
    limpa.startsWith("blob:") ||
    limpa.startsWith("data:")
  ) {
    return limpa;
  }

  if (limpa.startsWith("/uploads/")) {
    return `${API_BASE_URL}${limpa}`;
  }

  return limpa;
}

function inferirCategoriaProduto(
  nome: string,
  descricao?: string | null,
): CategoriaId {
  const texto = `${nome} ${descricao ?? ""}`
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

  if (
    texto.includes("whey") ||
    texto.includes("creatina") ||
    texto.includes("pre-treino") ||
    texto.includes("pré-treino") ||
    texto.includes("suplement") ||
    texto.includes("goma")
  ) {
    return "suplementos";
  }

  if (
    texto.includes("camiseta") ||
    texto.includes("camisa") ||
    texto.includes("dry fit") ||
    texto.includes("bermuda") ||
    texto.includes("legging") ||
    texto.includes("regata")
  ) {
    return "roupas";
  }

  if (
    texto.includes("tenis") ||
    texto.includes("tênis") ||
    texto.includes("calcad") ||
    texto.includes("calçad")
  ) {
    return "calcados";
  }

  if (texto.includes("mochila") || texto.includes("bolsa")) {
    return "bolsas";
  }

  return "acessorios";
}

export function mapearProdutoAPI(item: ProdutoAPI): Produto {
  const precoNumero = Number(item.preco);
  const imagemResolvida = resolverUrlImagem(item.urlImagem);
  const categoriaDaAPI = categoriaBancoParaId(item.categoria);

  return {
    id: item.id,
    nome: item.nome.trim(),
    descricao: item.descricao ?? null,
    preco: Number.isFinite(precoNumero) ? precoNumero : 0,
    estoque: typeof item.estoque === "number" ? item.estoque : 0,
    categoria:
      categoriaDaAPI ?? inferirCategoriaProduto(item.nome, item.descricao),
    imagem: imagemResolvida,
    detalhe:
      typeof item.estoque === "number"
        ? item.estoque > 0
          ? `${item.estoque} un. em estoque`
          : "Sem estoque"
        : undefined,
  };
}