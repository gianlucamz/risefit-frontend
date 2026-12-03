"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import SomenteVisitante from "./SomenteVisitante";
import { categorias, type CategoriaId } from "@/data/produtos";

interface LojaSidebarProps {
  categoriaAtiva?: CategoriaId | null;
  explorarPrefixoHref?: string;
}

const linkSidebar =
  "block text-left text-[13px] font-medium text-zinc-800 transition-colors hover:text-brand";

export default function LojaSidebar({
  categoriaAtiva = null,
  explorarPrefixoHref = "",
}: LojaSidebarProps) {
  const router = useRouter();

  function irParaCategoria(catId: CategoriaId) {
    router.push(`/loja/categoria/${catId}`);
  }

  return (
    <aside className="hidden border-r border-gray-200 bg-white lg:block">
      <nav
        aria-label="Navegação da loja"
        className="sticky top-25 px-6 py-8 text-zinc-900"
      >
        <h2 className="text-sm font-bold text-zinc-900">Explorar</h2>
        <ul className="mt-3 space-y-2">
          <li>
            <Link
              href={`${explorarPrefixoHref}#mais-vendidos`}
              className={linkSidebar}
            >
              Mais Vendidos
            </Link>
          </li>
          <li>
            <Link
              href={`${explorarPrefixoHref}#novidades`}
              className={linkSidebar}
            >
              Novidades na RiseFit
            </Link>
          </li>
          <li>
            <Link
              href={`${explorarPrefixoHref}#produtos-em-alta`}
              className={linkSidebar}
            >
              Produtos em Alta
            </Link>
          </li>
        </ul>

        <hr className="my-6 border-gray-200" />

        <h2 className="text-sm font-bold text-zinc-900">Categorias</h2>
        <ul className="mt-3 space-y-2">
          {categorias.map((c) => {
            const ativa = categoriaAtiva === c.id;
            return (
              <li key={c.id}>
                <button
                  type="button"
                  onClick={() => irParaCategoria(c.id)}
                  aria-pressed={ativa}
                  className={`${linkSidebar} ${
                    ativa ? "font-bold text-brand" : ""
                  }`}
                >
                  {c.rotulo}
                </button>
              </li>
            );
          })}
        </ul>

        <hr className="my-6 border-gray-200" />

        <h2 className="text-sm font-bold text-zinc-900">Configurações</h2>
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
  );
}