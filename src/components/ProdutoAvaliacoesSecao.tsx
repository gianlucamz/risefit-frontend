"use client";

import { useCallback, useState } from "react";
import Estrelas from "./Estrelas";
import ProdutoAvaliacoes from "./ProdutoAvaliacoes";
import type { AvaliacaoProduto } from "@/data/produtoDetalhes";

export default function ProdutoAvaliacoesSecao({
  produtoId,
  avaliacaoInicial,
  totalInicial,
  avaliacoesIniciais,
}: {
  produtoId: number;
  avaliacaoInicial: number;
  totalInicial: number;
  avaliacoesIniciais: AvaliacaoProduto[];
}) {
  const [mediaNotas, setMediaNotas] = useState<number>(avaliacaoInicial);
  const [totalAvaliacoes, setTotalAvaliacoes] = useState<number>(totalInicial);

  const handleResumoChange = useCallback(
    (resumo: { mediaNotas: number; totalAvaliacoes: number }) => {
      setMediaNotas(resumo.mediaNotas);
      setTotalAvaliacoes(resumo.totalAvaliacoes);
    },
    [],
  );

  const notaFormatada = mediaNotas.toFixed(1).replace(".", ",");

  return (
    <section
      className="order-5 lg:mt-14 lg:px-7"
      aria-labelledby="titulo-avaliacoes"
    >
      <h2
        id="titulo-avaliacoes"
        className="text-xl font-bold text-dark uppercase lg:text-[22px]"
      >
        Avaliações
      </h2>
      <div className="mt-2 flex items-center gap-3">
        <span className="text-5xl font-semibold text-dark">
          {notaFormatada}
        </span>
        <Estrelas nota={mediaNotas} tamanho={44} />
      </div>
      <p className="mt-1 text-[15px] text-gray-500">
        ({totalAvaliacoes} {totalAvaliacoes === 1 ? "Avaliação" : "Avaliações"})
      </p>
      <div className="lg:-ml-2">
        <ProdutoAvaliacoes
          produtoId={produtoId}
          avaliacoesIniciais={avaliacoesIniciais}
          onResumoChange={handleResumoChange}
        />
      </div>
    </section>
  );
}
