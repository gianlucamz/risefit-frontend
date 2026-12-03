"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import LojaSidebar from "@/components/LojaSidebar";
import ProdutoCard from "@/components/ProdutoCard";
import {
  categorias,
  mapearProdutoAPI,
  type CategoriaId,
  type Produto,
} from "@/data/produtos";
import { obterProdutosAPI } from "@/services/api";

const ITENS_POR_LINHA = 4;

function normalizar(texto: string) {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

export default function CategoriaLojaPage() {
  const params = useParams<{ categoria: string }>();
  const categoriaParam = params?.categoria;

  const categoriaValida = useMemo(() => {
    return categorias.find((c) => c.id === categoriaParam) ?? null;
  }, [categoriaParam]);

  const [produtos, setProdutos] = useState<Produto[]>([]);
  const [carregando, setCarregando] = useState(Boolean(categoriaValida));
  const [erro, setErro] = useState<string | null>(null);
  const [busca, setBusca] = useState("");

  const carregar = useCallback(async () => {
    setCarregando(true);
    setErro(null);
    try {
      const lista = await obterProdutosAPI(false);
      const mapeados = lista.map(mapearProdutoAPI).sort((a, b) => b.id - a.id);
      setProdutos(mapeados);
    } catch (err) {
      setErro(
        err instanceof Error
          ? err.message
          : "Não foi possível carregar os produtos desta categoria.",
      );
    } finally {
      setCarregando(false);
    }
  }, []);

  useEffect(() => {
    if (!categoriaValida) return;

    let cancelado = false;

    async function buscarInicial() {
      try {
        const lista = await obterProdutosAPI(false);
        if (!cancelado) {
          const mapeados = lista
            .map(mapearProdutoAPI)
            .sort((a, b) => b.id - a.id);
          setProdutos(mapeados);
          setErro(null);
        }
      } catch (err) {
        if (!cancelado) {
          setErro(
            err instanceof Error
              ? err.message
              : "Não foi possível carregar os produtos desta categoria.",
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
  }, [categoriaValida]);

  const produtosDaCategoria = useMemo(() => {
    if (!categoriaValida) return [];
    const idCat: CategoriaId = categoriaValida.id;
    const termo = normalizar(busca.trim());

    return produtos.filter(
      (p) =>
        p.categoria === idCat &&
        (!termo ||
          normalizar(p.nome).includes(termo) ||
          (p.descricao ? normalizar(p.descricao).includes(termo) : false)),
    );
  }, [produtos, categoriaValida, busca]);

  const linhasDeProdutos = useMemo(() => {
    const linhas: Produto[][] = [];
    for (let i = 0; i < produtosDaCategoria.length; i += ITENS_POR_LINHA) {
      linhas.push(produtosDaCategoria.slice(i, i + ITENS_POR_LINHA));
    }
    return linhas;
  }, [produtosDaCategoria]);

  return (
    <div className="lg:grid lg:grid-cols-[310px_1fr] xl:grid-cols-[360px_1fr]">
      <LojaSidebar
        categoriaAtiva={categoriaValida?.id ?? null}
        explorarPrefixoHref="/loja"
      />

      <div className="min-w-0 px-6 py-10 lg:px-12 lg:py-14">
        <div className="mx-auto max-w-275">
          <h1 className="text-center text-3xl font-extrabold uppercase tracking-tight text-dark sm:text-4xl lg:text-5xl">
            {categoriaValida
              ? categoriaValida.rotulo
              : "Categoria não encontrada"}
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-center text-sm text-dark lg:text-base">
            {categoriaValida
              ? `Confira todos os produtos disponíveis em ${categoriaValida.rotulo} na RiseFit`
              : "A categoria solicitada não foi encontrada na loja."}
          </p>

          {categoriaValida && (
            <div className="mx-auto mt-10 flex max-w-160 items-center gap-3 rounded-lg border border-gray-200 bg-white px-5 py-4 shadow-sm focus-within:border-brand">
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
                placeholder={`Buscar em ${categoriaValida.rotulo}...`}
                aria-label="Buscar produtos na categoria"
                className="w-full bg-transparent text-sm text-dark outline-none placeholder:text-gray-400"
              />
            </div>
          )}

          {!categoriaValida ? (
            <p className="mt-10 rounded-2xl bg-white p-8 text-center text-sm text-gray-600 shadow-sm">
              A categoria solicitada não existe.{" "}
              <Link
                href="/loja"
                className="font-semibold text-brand hover:underline"
              >
                Voltar ao catálogo
              </Link>
            </p>
          ) : carregando ? (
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
                onClick={carregar}
                className="mt-4 cursor-pointer rounded-lg bg-brand px-4 py-2 text-xs font-semibold text-white hover:opacity-90"
              >
                Tentar novamente
              </button>
            </div>
          ) : linhasDeProdutos.length === 0 ? (
            <p className="mt-12 rounded-2xl bg-white p-8 text-center text-sm text-gray-600 shadow-sm">
              {busca.trim()
                ? "Nenhum produto encontrado com esse termo nesta categoria."
                : "Nenhum produto cadastrado nesta categoria no momento."}
            </p>
          ) : (
            <div className="mt-12 space-y-8">
              {linhasDeProdutos.map((linha, idxLinha) => (
                <section
                  key={idxLinha}
                  aria-label={`${categoriaValida.rotulo} - linha ${idxLinha + 1}`}
                >
                  <div className="grid grid-cols-2 gap-4 pb-2 sm:grid-cols-3 lg:grid-cols-4 lg:gap-5">
                    {linha.map((produto) => (
                      <ProdutoCard key={produto.id} produto={produto} />
                    ))}
                  </div>
                </section>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
