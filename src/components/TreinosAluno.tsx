"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { Cartao } from "@/components/PainelUI";
import { useUsuarioLogado } from "@/lib/sessao";
import {
  obterPlanosTreinoAPI,
  type DivisaoPlanoTreinoAPI,
  type PlanoTreinoAPI,
  type PlanoTreinoExercicioAPI,
} from "@/services/api";

const semInscricao = () => () => {};

function letraDoDia(dia: number) {
  return String.fromCharCode(64 + dia);
}

function ordenarExercicios(exercicios: PlanoTreinoExercicioAPI[]) {
  return [...exercicios].sort(
    (a, b) => (a.dia ?? 1) - (b.dia ?? 1) || a.ordem - b.ordem,
  );
}

function montarDivisoesFallback(
  plano: PlanoTreinoAPI,
): DivisaoPlanoTreinoAPI[] {
  const grupos = new Map<number, DivisaoPlanoTreinoAPI>();

  for (const item of ordenarExercicios(plano.exercicios ?? [])) {
    const dia = item.dia ?? 1;
    const letra = letraDoDia(dia);
    const codigo = `Treino ${letra}`;
    const grupo = grupos.get(dia) ?? {
      dia,
      letra,
      codigo,
      titulo: item.tituloDia?.trim() || codigo,
      exercicios: [],
    };

    grupo.exercicios.push(item);
    grupos.set(dia, grupo);
  }

  return [...grupos.values()]
    .sort((a, b) => a.dia - b.dia)
    .map((grupo) => ({
      ...grupo,
      exercicios: [...grupo.exercicios].sort((a, b) => a.ordem - b.ordem),
    }));
}

function obterDivisoes(plano: PlanoTreinoAPI): DivisaoPlanoTreinoAPI[] {
  if (plano.divisoes && plano.divisoes.length > 0) {
    return [...plano.divisoes]
      .sort((a, b) => a.dia - b.dia)
      .map((divisao) => ({
        ...divisao,
        exercicios: [...divisao.exercicios].sort(
          (a, b) => a.ordem - b.ordem,
        ),
      }));
  }

  return montarDivisoesFallback(plano);
}

function formatarDescanso(segundos?: number | null) {
  if (segundos === null || segundos === undefined) return "Não informado";
  if (segundos < 60) return `${segundos}s`;

  const minutos = Math.floor(segundos / 60);
  const resto = segundos % 60;
  return resto ? `${minutos}min ${resto}s` : `${minutos}min`;
}

function tituloDaDivisao(divisao: DivisaoPlanoTreinoAPI) {
  return divisao.titulo && divisao.titulo !== divisao.codigo
    ? `${divisao.codigo} — ${divisao.titulo}`
    : divisao.codigo;
}

export default function TreinosAluno({
  usuarioId,
}: {
  usuarioId?: number | string;
}) {
  const usuarioLogado = useUsuarioLogado();
  const montado = useSyncExternalStore(
    semInscricao,
    () => true,
    () => false,
  );

  const [resultado, setResultado] = useState<{
    idUsuario: number;
    planos: PlanoTreinoAPI[];
    erro: string | null;
  } | null>(null);
  const [selecaoDivisao, setSelecaoDivisao] = useState<{
    idUsuario: number;
    dia: number;
  } | null>(null);

  const idUsuario = useMemo(() => {
    const informado = usuarioId ?? usuarioLogado?.id;
    const numero =
      typeof informado === "number" ? informado : Number(informado);

    return Number.isInteger(numero) && numero > 0 ? numero : undefined;
  }, [usuarioId, usuarioLogado?.id]);

  useEffect(() => {
    if (!montado || !idUsuario) return;

    let ativo = true;

    obterPlanosTreinoAPI(idUsuario)
      .then((lista) => {
        if (ativo) {
          setResultado({ idUsuario, planos: lista, erro: null });
        }
      })
      .catch((e) => {
        if (!ativo) return;
        setResultado({
          idUsuario,
          planos: [],
          erro:
            e instanceof Error
              ? e.message
              : "Não foi possível carregar seus treinos agora.",
        });
      });

    return () => {
      ativo = false;
    };
  }, [idUsuario, montado]);

  const resultadoAtual =
    resultado && resultado.idUsuario === idUsuario ? resultado : null;
  const carregando = !montado || (!!idUsuario && !resultadoAtual);

  const plano = useMemo(() => {
    const planos = resultadoAtual?.planos ?? [];
    return planos.find((item) => item.ativo) ?? planos[0] ?? null;
  }, [resultadoAtual]);

  const divisoes = useMemo(
    () => (plano ? obterDivisoes(plano) : []),
    [plano],
  );

  const diaAtivo =
    selecaoDivisao && selecaoDivisao.idUsuario === idUsuario
      ? selecaoDivisao.dia
      : null;

  const divisaoAtiva =
    divisoes.find((divisao) => divisao.dia === diaAtivo) ?? divisoes[0] ?? null;

  if (carregando) {
    return (
      <Cartao titulo="Treinos">
        <p className="text-sm text-gray-500">Carregando seus treinos...</p>
      </Cartao>
    );
  }

  if (resultadoAtual?.erro) {
    return (
      <Cartao titulo="Treinos">
        <p className="text-sm text-gray-500">{resultadoAtual.erro}</p>
      </Cartao>
    );
  }

  if (!montado || !idUsuario || !plano || divisoes.length === 0 || !divisaoAtiva) {
    return (
      <Cartao titulo="Treinos">
        <p className="text-base font-semibold text-dark">
          Você ainda não tem um plano de treino vinculado à sua conta.
        </p>
        <p className="mt-2 text-sm text-gray-500">
          Fale com seu profissional ou com a equipe RiseFit para montar seu
          treino personalizado.
        </p>
      </Cartao>
    );
  }

  const quantidadeExercicios = divisaoAtiva.exercicios.length;

  return (
    <Cartao titulo="Treinos">
      <p className="text-sm text-gray-500">{plano.nome}</p>

      <div
        role="tablist"
        aria-label="Divisões de treino"
        className="mt-4 flex flex-wrap gap-2"
      >
        {divisoes.map((divisao) => {
          const ativa = divisao.dia === divisaoAtiva.dia;

          return (
            <button
              key={divisao.dia}
              type="button"
              role="tab"
              aria-selected={ativa}
              aria-controls={`treino-divisao-${divisao.dia}`}
              id={`treino-divisao-tab-${divisao.dia}`}
              onClick={() =>
                setSelecaoDivisao({ idUsuario, dia: divisao.dia })
              }
              className={`inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border px-4 py-2 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 ${
                ativa
                  ? "border-brand bg-brand text-white"
                  : "border-gray-300 bg-white text-dark hover:border-brand hover:text-brand"
              }`}
            >
              <span className="text-base leading-none">{divisao.letra}</span>
              <span className={ativa ? "text-white/90" : "text-gray-500"}>
                {divisao.codigo}
              </span>
            </button>
          );
        })}
      </div>

      <div
        role="tabpanel"
        id={`treino-divisao-${divisaoAtiva.dia}`}
        aria-labelledby={`treino-divisao-tab-${divisaoAtiva.dia}`}
        className="mt-5 border-t border-gray-200 pt-5"
      >
        <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between sm:gap-4">
          <h3 className="text-lg font-bold text-dark">
            {tituloDaDivisao(divisaoAtiva)}
          </h3>
          <p className="text-xs text-gray-500">
            {quantidadeExercicios}{" "}
            {quantidadeExercicios === 1 ? "exercício" : "exercícios"}
          </p>
        </div>

        {quantidadeExercicios === 0 ? (
          <p className="mt-4 text-sm text-gray-500">
            Nenhum exercício cadastrado nesta divisão.
          </p>
        ) : (
          <ol className="mt-4 space-y-3">
            {divisaoAtiva.exercicios.map((item) => {
              const nome = item.exercicio?.nome ?? `Exercício ${item.ordem}`;
              const grupoMuscular = item.exercicio?.grupoMuscular;
              const carga = item.carga?.trim();

              return (
                <li
                  key={item.id}
                  className="rounded-xl border border-gray-200 p-4"
                >
                  <div className="flex items-start gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-dark text-sm">
                      {item.ordem}
                    </span>

                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-dark">{nome}</p>
                      <p className="mt-0.5 text-xs text-gray-500">
                        {grupoMuscular || "Grupo muscular não informado"}
                      </p>

                      <dl className="mt-3 grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
                        <div>
                          <dt className="text-xs text-gray-500">Séries</dt>
                          <dd className="font-semibold text-dark">
                            {item.series}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-xs text-gray-500">Repetições</dt>
                          <dd className="font-semibold text-dark">
                            {item.repeticoes}
                          </dd>
                        </div>
                        {carga && (
                          <div>
                            <dt className="text-xs text-gray-500">Carga</dt>
                            <dd className="font-semibold text-dark">{carga}</dd>
                          </div>
                        )}
                        <div>
                          <dt className="text-xs text-gray-500">Descanso</dt>
                          <dd className="font-semibold text-dark">
                            {formatarDescanso(item.descansoSeg)}
                          </dd>
                        </div>
                      </dl>

                      {item.observacoes && (
                        <p className="mt-3 rounded-lg bg-[#f8f8f9] px-3 py-2 text-xs text-gray-600">
                          {item.observacoes}
                        </p>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </div>
    </Cartao>
  );
}
