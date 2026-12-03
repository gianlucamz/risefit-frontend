import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import Estrelas from "@/components/Estrelas";
import ProdutoAvaliacoesSecao from "@/components/ProdutoAvaliacoesSecao";
import ProdutoCompra from "@/components/ProdutoCompra";
import { detalhesProduto } from "@/data/produtoDetalhes";
import {
  mapearProdutoAPI,
  produtoPorId,
  produtos as produtosEstaticos,
  type Produto,
} from "@/data/produtos";
import { obterProdutosAPI } from "@/services/api";

export function generateStaticParams() {
  return produtosEstaticos.map((p) => ({ id: String(p.id) }));
}

async function carregarCatalogo(): Promise<Produto[]> {
  try {
    const lista = await obterProdutosAPI(false);
    if (lista.length > 0) {
      return lista.map(mapearProdutoAPI);
    }
  } catch {
    // Fallback para catálogo estático se a API estiver indisponível no build/SSR
  }
  return produtosEstaticos;
}

async function buscar(id: string) {
  const idNumerico = Number(id);
  if (!Number.isSafeInteger(idNumerico) || idNumerico <= 0) {
    return null;
  }

  const catalogo = await carregarCatalogo();
  const produto =
    catalogo.find((p) => p.id === idNumerico) ?? produtoPorId(idNumerico);

  if (!produto) return null;

  const detalhesBase = detalhesProduto(produto.id);
  const descricao =
    produto.descricao && produto.descricao.trim()
      ? [produto.descricao.trim()]
      : (detalhesBase?.descricao ?? [
          `${produto.nome} disponível na Loja RiseFit.`,
        ]);

  const emEstoque =
    typeof produto.estoque === "number"
      ? produto.estoque > 0
      : (detalhesBase?.emEstoque ?? true);

  return {
    produto,
    relacionados: catalogo.filter((p) => p.id !== produto.id),
    detalhes: {
      descricao,
      emEstoque,
      avaliacao: detalhesBase?.avaliacao ?? 0,
      totalAvaliacoes: detalhesBase?.totalAvaliacoes ?? 0,
      avaliacoes: detalhesBase?.avaliacoes ?? [],
      ficha: detalhesBase?.ficha ?? [],
    },
  };
}

export async function generateMetadata({
  params,
}: PageProps<"/loja/[id]">): Promise<Metadata> {
  const { id } = await params;
  const achado = await buscar(id);
  return {
    title: achado
      ? `${achado.produto.nome} | Loja RiseFit`
      : "Produto | Loja RiseFit",
  };
}

const moeda = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});
const numero = (v: number) =>
  v.toLocaleString("pt-BR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

function parcelamento(preco: number) {
  const vezes = Math.max(1, Math.min(12, Math.floor(preco / 5)));
  return vezes > 1 ? { vezes, valor: preco / vezes } : null;
}

export default async function ProdutoPage({ params }: PageProps<"/loja/[id]">) {
  const { id } = await params;
  const achado = await buscar(id);
  if (!achado) notFound();
  const { produto, detalhes, relacionados } = achado;

  const parcelas = parcelamento(produto.preco);
  const relacionadosExibidos = relacionados.slice(0, 6);

  return (
    <main className="bg-white px-3 pt-5 pb-10 lg:px-4 lg:pt-20 lg:pb-14">
      <div className="mx-auto max-w-360">
        <Link
          href="/loja"
          className="text-xs font-medium text-brand hover:underline lg:hidden"
        >
          ← Loja
        </Link>

        {/* Topo: Imagem + Informações de compra */}
        <div className="mt-3 flex flex-col gap-8 lg:mt-0 lg:grid lg:grid-cols-[1.35fr_1fr] lg:items-start lg:gap-10">
          <section aria-label="Imagens do produto">
            <div className="relative mx-auto aspect-470/400 w-full max-w-120 lg:mt-4">
              {produto.imagem ? (
                <Image
                  src={produto.imagem}
                  alt={produto.nome}
                  fill
                  priority
                  sizes="(min-width: 1024px) 480px, 100vw"
                  className="object-contain"
                />
              ) : (
                <div className="absolute inset-0 flex items-center justify-center rounded-xl bg-gray-100 text-brand/40">
                  <svg
                    width="64"
                    height="64"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11" />
                  </svg>
                </div>
              )}
            </div>
            {produto.imagem && (
              <ul className="mt-4 flex justify-center gap-2.5 lg:mt-6">
                <li>
                  <span className="relative block h-15 w-13.5 overflow-hidden rounded-sm border-2 border-brand bg-white">
                    <Image
                      src={produto.imagem}
                      alt=""
                      fill
                      sizes="54px"
                      className="object-contain p-1"
                    />
                  </span>
                </li>
              </ul>
            )}
          </section>

          <section aria-labelledby="titulo-produto">
            <h1
              id="titulo-produto"
              className="text-xl leading-6.5 font-bold text-dark lg:text-[22px] lg:leading-7.5"
            >
              {produto.nome}
            </h1>
            <p className="mt-2 flex items-center gap-2 text-xs font-semibold text-dark">
              <Estrelas nota={detalhes.avaliacao} tamanho={18} />(
              {detalhes.totalAvaliacoes})
            </p>
            <p className="mt-3 text-[32px] leading-none font-extrabold text-brand lg:text-[34px]">
              {moeda.format(produto.preco)}
            </p>
            <p className="mt-1 text-xs text-gray-600">À vista</p>
            {parcelas && (
              <p className="mt-1.5 text-xs text-gray-600">
                Em até {parcelas.vezes}x de{" "}
                <strong className="text-dark">{numero(parcelas.valor)}</strong>{" "}
                sem juros
              </p>
            )}
            <p
              className={`mt-2.5 text-xs font-semibold ${detalhes.emEstoque ? "text-brand" : "text-red-600"}`}
            >
              {detalhes.emEstoque
                ? typeof produto.estoque === "number"
                  ? `Em estoque (${produto.estoque} disponíveis)`
                  : "Em estoque"
                : "Indisponível"}
            </p>

            <ProdutoCompra
              produtoId={produto.id}
              emEstoque={detalhes.emEstoque}
            />
          </section>
        </div>

        {/* Conteúdo inferior em fluxo vertical único (largura padrão, sem divisão em colunas) */}
        <div className="mt-9 space-y-9 border-t border-gray-200 pt-8 lg:mt-11 lg:space-y-10">
          <section aria-labelledby="titulo-descricao">
            <h2
              id="titulo-descricao"
              className="text-lg font-bold text-dark uppercase lg:text-xl"
            >
              Descrição do produto
            </h2>
            <div className="mt-2.5 space-y-4 text-sm leading-6 text-dark lg:text-[15.5px]">
              {detalhes.descricao.map((p, i) => (
                <p key={i}>{p}</p>
              ))}
            </div>
          </section>

          {detalhes.ficha.length > 0 && (
            <section aria-labelledby="titulo-ficha">
              <h2
                id="titulo-ficha"
                className="text-lg font-bold text-dark uppercase lg:text-xl"
              >
                Ficha técnica
              </h2>
              <dl className="mt-2.5 space-y-4 text-sm leading-5 text-dark">
                {detalhes.ficha.map((bloco) => (
                  <div key={bloco.titulo}>
                    <dt className="font-semibold">{bloco.titulo}:</dt>
                    {bloco.itens.map((item) => (
                      <dd key={item}>- {item}</dd>
                    ))}
                  </div>
                ))}
              </dl>
            </section>
          )}

          <ProdutoAvaliacoesSecao
            produtoId={produto.id}
            avaliacaoInicial={detalhes.avaliacao}
            totalInicial={detalhes.totalAvaliacoes}
            avaliacoesIniciais={detalhes.avaliacoes}
          />

          {relacionadosExibidos.length > 0 && (
            <section aria-labelledby="titulo-relacionados">
              <h2
                id="titulo-relacionados"
                className="text-lg font-bold text-dark uppercase lg:text-xl"
              >
                Produtos relacionados
              </h2>
              <ul className="-mx-3 mt-4 flex snap-x gap-4 overflow-x-auto px-3 pb-3 lg:mx-0 lg:mt-6 lg:grid lg:grid-cols-6 lg:gap-5 lg:overflow-visible lg:px-0">
                {relacionadosExibidos.map((p) => (
                  <li key={p.id} className="w-52 shrink-0 snap-start lg:w-auto">
                    <Link
                      href={`/loja/${p.id}`}
                      className="flex h-full flex-col justify-between rounded-2xl bg-white p-3.5 shadow-[0_2px_10px_rgba(10,12,17,0.12)] transition-shadow hover:shadow-[0_6px_18px_rgba(124,58,237,0.25)]"
                    >
                      <div>
                        <span className="relative block h-40 w-full">
                          {p.imagem && (
                            <Image
                              src={p.imagem}
                              alt=""
                              fill
                              sizes="(min-width: 1024px) 220px, 208px"
                              className="object-contain"
                            />
                          )}
                        </span>
                        <span className="mt-3 line-clamp-3 text-xs leading-4.5 font-bold text-dark lg:text-sm">
                          {p.nome}
                        </span>
                      </div>
                      <span className="mt-2 block text-sm font-extrabold text-brand lg:text-base">
                        {moeda.format(p.preco)}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>
    </main>
  );
}
