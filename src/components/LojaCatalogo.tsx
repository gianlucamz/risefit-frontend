"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import LojaSidebar from "./LojaSidebar";
import ProdutoCard from "./ProdutoCard";
import {
  categorias,
  mapearProdutoAPI,
  type CategoriaId,
  type Produto,
} from "@/data/produtos";
import { obterProdutosAPI } from "@/services/api";

const MAX_PRODUTOS_CARROSSEL = 8;
const ITENS_POR_PAGINA_CARROSSEL = 4;

function normalizar(texto: string) {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function ordenarMaisRecentes(lista: Produto[]): Produto[] {
  return [...lista].sort((a, b) => b.id - a.id);
}

export default function LojaCatalogo() {
  const router = useRouter();
  const [produtosAPI, setProdutosAPI] = useState<Produto[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [busca, setBusca] = useState("");
  const [categoriaSelecionada, setCategoriaSelecionada] =
    useState<CategoriaId | null>(null);

  const carregarProdutos = useCallback(async () => {
    setCarregando(true);
    setErro(null);
    try {
      const lista = await obterProdutosAPI(false);
      setProdutosAPI(ordenarMaisRecentes(lista.map(mapearProdutoAPI)));
    } catch (err) {
      setErro(
        err instanceof Error
          ? err.message
          : "Não foi possível carregar os produtos da loja.",
      );
    } finally {
      setCarregando(false);
    }
  }, []);

  useEffect(() => {
    let cancelado = false;

    async function buscarInicial() {
      try {
        const lista = await obterProdutosAPI(false);
        if (!cancelado) {
          setProdutosAPI(ordenarMaisRecentes(lista.map(mapearProdutoAPI)));
          setErro(null);
        }
      } catch (err) {
        if (!cancelado) {
          setErro(
            err instanceof Error
              ? err.message
              : "Não foi possível carregar os produtos da loja.",
          );
        }
      } finally {
        if (!cancelado) {
          setCarregando(false);
        }
      }
    }

    void buscarInicial();

    return () => {
      cancelado = true;
    };
  }, []);

  const filtrando = busca.trim() !== "" || categoriaSelecionada !== null;

  const resultados = useMemo(() => {
    const termo = normalizar(busca.trim());
    return produtosAPI.filter(
      (p) =>
        (!categoriaSelecionada || p.categoria === categoriaSelecionada) &&
        (!termo ||
          normalizar(p.nome).includes(termo) ||
          (p.descricao ? normalizar(p.descricao).includes(termo) : false)),
    );
  }, [produtosAPI, busca, categoriaSelecionada]);

  const oitoMaisRecentes = useMemo(
    () => produtosAPI.slice(0, MAX_PRODUTOS_CARROSSEL),
    [produtosAPI],
  );

  const maisVendidos = useMemo(
    () => oitoMaisRecentes.slice(0, MAX_PRODUTOS_CARROSSEL),
    [oitoMaisRecentes],
  );

  const novidades = useMemo(
    () => oitoMaisRecentes.slice(0, MAX_PRODUTOS_CARROSSEL),
    [oitoMaisRecentes],
  );

  const produtosEmAlta = useMemo(
    () => oitoMaisRecentes.slice(0, MAX_PRODUTOS_CARROSSEL),
    [oitoMaisRecentes],
  );

  const produtosPorCategoria = useMemo(() => {
    return categorias.map((cat) => ({
      ...cat,
      produtos: produtosAPI
        .filter((p) => p.categoria === cat.id)
        .slice(0, MAX_PRODUTOS_CARROSSEL),
    }));
  }, [produtosAPI]);

  function irParaCategoria(catId: CategoriaId) {
    setCategoriaSelecionada(catId);
    router.push(`/loja/categoria/${catId}`);
  }

  function limparFiltros() {
    setBusca("");
    setCategoriaSelecionada(null);
  }

  return (
    <div className="lg:grid lg:grid-cols-[310px_1fr] xl:grid-cols-[360px_1fr]">
      <LojaSidebar categoriaAtiva={categoriaSelecionada} />

      <div className="min-w-0 px-6 py-10 lg:px-12 lg:py-14">
        <div className="mx-auto max-w-275">
          <h1 className="text-center text-3xl font-extrabold uppercase tracking-tight text-dark sm:text-4xl lg:text-5xl">
            Equipamentos e suplementos
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-center text-sm text-dark lg:text-base">
            Tudo o que você precisa para potencializar seus treinos e alcançar
            seus objetivos com qualidade e confiança
          </p>

          <div className="mx-auto mt-12 flex max-w-160 items-center gap-3 rounded-lg border border-gray-200 bg-white px-5 py-4 shadow-sm focus-within:border-brand">
            <svg
              width="22"
              height="22"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="shrink-0 text-dark"
              aria-hidden="true"
            >
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.5-3.5" />
            </svg>
            <input
              type="search"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Busque na RiseFit..."
              aria-label="Buscar produtos"
              className="w-full bg-transparent text-sm text-dark outline-none placeholder:text-gray-400"
            />
          </div>

          {/* Categorias no celular */}
          <div
            className="-mx-6 mt-6 flex gap-2 overflow-x-auto px-6 pb-1 lg:hidden"
            role="group"
            aria-label="Categorias"
          >
            {categorias.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => irParaCategoria(c.id)}
                aria-pressed={categoriaSelecionada === c.id}
                className={`shrink-0 rounded-full border px-4 py-2 text-xs font-semibold transition-colors ${
                  categoriaSelecionada === c.id
                    ? "border-brand bg-brand text-white"
                    : "border-gray-300 bg-white text-dark"
                }`}
              >
                {c.rotulo}
              </button>
            ))}
          </div>

          {carregando ? (
            <div className="mt-12 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 lg:gap-5">
              {Array.from({ length: 4 }).map((_, i) => (
                <div
                  key={i}
                  className="h-72 animate-pulse rounded-2xl bg-white p-4 shadow-md"
                />
              ))}
            </div>
          ) : erro ? (
            <div className="mt-12 rounded-2xl bg-white p-8 text-center shadow-sm">
              <p className="text-sm font-medium text-red-600">{erro}</p>
              <button
                type="button"
                onClick={carregarProdutos}
                className="mt-4 cursor-pointer rounded-lg bg-brand px-4 py-2 text-xs font-semibold text-white hover:opacity-90"
              >
                Tentar novamente
              </button>
            </div>
          ) : filtrando ? (
            <Secao titulo="Resultados" id="resultados">
              {resultados.length > 0 ? (
                <CarrosselProdutos
                  lista={resultados.slice(0, MAX_PRODUTOS_CARROSSEL)}
                />
              ) : (
                <p className="rounded-2xl bg-white p-8 text-center text-sm text-gray-600 shadow-sm">
                  Nenhum produto encontrado.{" "}
                  <button
                    type="button"
                    onClick={limparFiltros}
                    className="font-semibold text-brand hover:underline"
                  >
                    Limpar filtros
                  </button>
                </p>
              )}
            </Secao>
          ) : produtosAPI.length === 0 ? (
            <p className="mt-12 rounded-2xl bg-white p-8 text-center text-sm text-gray-600 shadow-sm">
              Nenhum produto disponível no momento.
            </p>
          ) : (
            <>
              <Secao titulo="Mais Vendidos" id="mais-vendidos">
                <CarrosselProdutos lista={maisVendidos} />
              </Secao>
              <Secao titulo="Novidades na RiseFit" id="novidades">
                <CarrosselProdutos lista={novidades} />
              </Secao>
              <Secao titulo="Produtos em Alta" id="produtos-em-alta">
                <CarrosselProdutos lista={produtosEmAlta} />
              </Secao>

              {produtosPorCategoria.map((grupo) => (
                <Secao
                  key={grupo.id}
                  titulo={grupo.rotulo}
                  id={`categoria-${grupo.id}`}
                  hrefVerTodos={`/loja/categoria/${grupo.id}`}
                >
                  {grupo.produtos.length > 0 ? (
                    <CarrosselProdutos lista={grupo.produtos} />
                  ) : (
                    <p className="rounded-2xl bg-white p-6 text-sm text-gray-500 shadow-sm">
                      Nenhum produto cadastrado nesta categoria no momento.
                    </p>
                  )}
                </Secao>
              ))}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function Secao({
  titulo,
  id,
  hrefVerTodos,
  children,
}: {
  titulo: string;
  id: string;
  hrefVerTodos?: string;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className="mt-12 scroll-mt-28">
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-lg font-extrabold text-dark lg:text-xl">
          {titulo}
        </h2>
        {hrefVerTodos && (
          <Link
            href={hrefVerTodos}
            className="text-xs font-semibold text-brand hover:underline"
          >
            Ver todos →
          </Link>
        )}
      </div>
      <div className="mt-4">{children}</div>
    </section>
  );
}

function CarrosselProdutos({ lista }: { lista: Produto[] }) {
  const limitados = useMemo(
    () => lista.slice(0, MAX_PRODUTOS_CARROSSEL),
    [lista],
  );

  const paginas = useMemo(() => {
    const blocos: Produto[][] = [];
    for (let i = 0; i < limitados.length; i += ITENS_POR_PAGINA_CARROSSEL) {
      blocos.push(limitados.slice(i, i + ITENS_POR_PAGINA_CARROSSEL));
    }
    return blocos;
  }, [limitados]);

  const [indicePagina, setIndicePagina] = useState(0);

  const paginaSegura =
    paginas.length === 0 ? 0 : Math.min(indicePagina, paginas.length - 1);

  const itensAtuais = paginas[paginaSegura] ?? [];
  const temMultiplasPaginas = paginas.length > 1;
  const mostrarSetaDireita =
    temMultiplasPaginas && paginaSegura < paginas.length - 1;
  const mostrarSetaEsquerda = temMultiplasPaginas && paginaSegura > 0;

  return (
    <div>
      <div className="relative px-6 lg:px-14">
        <div className="grid grid-cols-2 gap-4 pb-2 sm:grid-cols-3 lg:grid-cols-4 lg:gap-5">
          {itensAtuais.map((produto) => (
            <ProdutoCard key={produto.id} produto={produto} />
          ))}
        </div>

        {mostrarSetaEsquerda && (
          <button
            type="button"
            onClick={() => setIndicePagina((prev) => Math.max(0, prev - 1))}
            aria-label="Voltar para a linha anterior de produtos"
            className="absolute top-1/2 left-0 z-10 flex h-10 w-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-gray-200 bg-white text-dark shadow-md transition-colors hover:border-brand hover:text-brand"
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="m15 18-6-6 6-6" />
            </svg>
          </button>
        )}

        {mostrarSetaDireita && (
          <button
            type="button"
            onClick={() =>
              setIndicePagina((prev) => Math.min(paginas.length - 1, prev + 1))
            }
            aria-label="Ver próxima linha de produtos"
            className="absolute top-1/2 right-0 z-10 flex h-10 w-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-gray-200 bg-white text-dark shadow-md transition-colors hover:border-brand hover:text-brand"
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="m9 18 6-6-6-6" />
            </svg>
          </button>
        )}
      </div>

      {temMultiplasPaginas && (
        <div className="mt-4 flex items-center gap-2 lg:px-14">
          {paginas.map((_, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => setIndicePagina(idx)}
              aria-label={`Página ${idx + 1} de ${paginas.length}`}
              aria-current={paginaSegura === idx ? "true" : undefined}
              className={`h-2.5 cursor-pointer rounded-full transition-all ${
                paginaSegura === idx
                  ? "w-6 bg-brand"
                  : "w-2.5 bg-gray-300 hover:bg-gray-400"
              }`}
            />
          ))}
        </div>
      )}
    </div>
  );
}
