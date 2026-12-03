"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import ProdutoCard from "./ProdutoCard";
import SomenteVisitante from "./SomenteVisitante";
import {
  categorias,
  mapearProdutoAPI,
  type CategoriaId,
  type Produto,
} from "@/data/produtos";
import { obterProdutosAPI } from "@/services/api";

function normalizar(texto: string) {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

const linkSidebar =
  "block text-left text-xs text-gray-700 transition-colors hover:text-brand";

export default function LojaCatalogo() {
  const [produtosAPI, setProdutosAPI] = useState<Produto[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [busca, setBusca] = useState("");
  const [categoria, setCategoria] = useState<CategoriaId | null>(null);

  const carregarProdutos = useCallback(async () => {
    setCarregando(true);
    setErro(null);
    try {
      const lista = await obterProdutosAPI(false);
      setProdutosAPI(lista.map(mapearProdutoAPI));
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
          setProdutosAPI(lista.map(mapearProdutoAPI));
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

  const filtrando = busca.trim() !== "" || categoria !== null;

  const resultados = useMemo(() => {
    const termo = normalizar(busca.trim());
    return produtosAPI.filter(
      (p) =>
        (!categoria || p.categoria === categoria) &&
        (!termo ||
          normalizar(p.nome).includes(termo) ||
          (p.descricao ? normalizar(p.descricao).includes(termo) : false)),
    );
  }, [produtosAPI, busca, categoria]);

  const maisVendidos = useMemo(() => produtosAPI.slice(0, 4), [produtosAPI]);
  const novidades = useMemo(() => {
    if (produtosAPI.length <= 4) return produtosAPI;
    return [...produtosAPI].slice(-4);
  }, [produtosAPI]);

  function limparFiltros() {
    setBusca("");
    setCategoria(null);
  }

  return (
    <div className="lg:grid lg:grid-cols-[256px_1fr]">
      <aside className="hidden border-r border-gray-200 bg-white lg:block">
        <nav
          aria-label="Navegação da loja"
          className="sticky top-25 px-10 py-8 text-dark"
        >
          <h2 className="text-sm font-bold">Explorar</h2>
          <ul className="mt-3 space-y-2">
            <li>
              <a href="#mais-vendidos" className={linkSidebar}>
                Mais Vendidos
              </a>
            </li>
            <li>
              <a href="#novidades" className={linkSidebar}>
                Novidades na RiseFit
              </a>
            </li>
            <li>
              <a href="#mais-vendidos" className={linkSidebar}>
                Produtos em Alta
              </a>
            </li>
          </ul>

          <hr className="my-6 border-gray-200" />

          <h2 className="text-sm font-bold">Categorias</h2>
          <ul className="mt-3 space-y-2">
            {categorias.map((c) => (
              <li key={c.id}>
                <button
                  type="button"
                  onClick={() => setCategoria(categoria === c.id ? null : c.id)}
                  aria-pressed={categoria === c.id}
                  className={`${linkSidebar} ${
                    categoria === c.id ? "font-bold text-brand" : ""
                  }`}
                >
                  {c.rotulo}
                </button>
              </li>
            ))}
          </ul>

          <hr className="my-6 border-gray-200" />

          <h2 className="text-sm font-bold">Configurações</h2>
          <ul className="mt-3 space-y-2">
            <li>
              <Link href="/carrinho" className={linkSidebar}>
                Meu carrinho
              </Link>
            </li>
            <SomenteVisitante>
              <li>
                <Link href="/login" className={linkSidebar}>
                  Faça seu login
                </Link>
              </li>
            </SomenteVisitante>
            <li>
              <Link href="/contato" className={linkSidebar}>
                Contato
              </Link>
            </li>
            <li>
              <Link href="/minha-conta" className={linkSidebar}>
                Minha Conta
              </Link>
            </li>
          </ul>
        </nav>
      </aside>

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
                onClick={() => setCategoria(categoria === c.id ? null : c.id)}
                aria-pressed={categoria === c.id}
                className={`shrink-0 rounded-full border px-4 py-2 text-xs font-semibold transition-colors ${
                  categoria === c.id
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
                <Grade lista={resultados} />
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
                <Grade lista={maisVendidos} />
              </Secao>
              <Secao titulo="Novidades na RiseFit" id="novidades">
                <Grade lista={novidades} />
              </Secao>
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
  children,
}: {
  titulo: string;
  id: string;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className="mt-12 scroll-mt-28">
      <h2 className="text-lg font-extrabold text-dark lg:text-xl">{titulo}</h2>
      <div className="mt-4">{children}</div>
    </section>
  );
}

function Grade({ lista }: { lista: Produto[] }) {
  return (
    <div className="grid grid-cols-2 gap-4 pb-2 sm:grid-cols-3 lg:grid-cols-4 lg:gap-5">
      {lista.map((produto) => (
        <ProdutoCard key={produto.id} produto={produto} />
      ))}
    </div>
  );
}
