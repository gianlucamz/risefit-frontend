"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AlertaErro, BotaoAcesso } from "./AcessoUI";
import { BotaoLink, IconeEmail, PainelEstado } from "./PainelUI";
import { CampoFormulario, LogoRiseFit, validarEmail } from "./CadastroForm";
import { atualizarUsuarioAPI, obterUsuariosAPI } from "@/services/api";

type EtapaSimulacao =
  | "informar_email"
  | "carregando_verificacao"
  | "alterar_senha"
  | "concluido";

const TEMPO_CARREGAMENTO_MS = 2500;

export default function RecuperarSenhaForm() {
  const [etapa, setEtapa] = useState<EtapaSimulacao>("informar_email");
  const [email, setEmail] = useState("");
  const [usuarioEncontrado, setUsuarioEncontrado] = useState<{
    id: number;
    nome?: string;
    email: string;
  } | null>(null);

  const [erroEmail, setErroEmail] = useState("");
  const [erroGeral, setErroGeral] = useState("");
  const [verificandoEmail, setVerificandoEmail] = useState(false);

  const [novaSenha, setNovaSenha] = useState("");
  const [confirmarSenha, setConfirmarSenha] = useState("");
  const [erroNovaSenha, setErroNovaSenha] = useState("");
  const [erroConfirmarSenha, setErroConfirmarSenha] = useState("");
  const [salvandoSenha, setSalvandoSenha] = useState(false);

  useEffect(() => {
    if (etapa !== "carregando_verificacao") return;

    const timer = window.setTimeout(() => {
      setEtapa("alterar_senha");
    }, TEMPO_CARREGAMENTO_MS);

    return () => window.clearTimeout(timer);
  }, [etapa]);

  async function handleBuscarEmail(e: React.FormEvent) {
    e.preventDefault();
    setErroGeral("");

    const valor = email.trim().toLowerCase();
    if (!valor) {
      setErroEmail("Informe o e-mail cadastrado.");
      return;
    }
    if (!validarEmail(valor)) {
      setErroEmail("Informe um e-mail válido.");
      return;
    }

    setErroEmail("");
    setVerificandoEmail(true);

    try {
      const usuarios = await obterUsuariosAPI();
      const encontrado = usuarios.find(
        (u) =>
          typeof u.email === "string" && u.email.trim().toLowerCase() === valor,
      );

      if (!encontrado || typeof encontrado.id !== "number") {
        setErroGeral("Nenhuma conta encontrada com este e-mail.");
        return;
      }

      setUsuarioEncontrado({
        id: encontrado.id,
        nome: encontrado.nome,
        email: encontrado.email,
      });
      setNovaSenha("");
      setConfirmarSenha("");
      setErroNovaSenha("");
      setErroConfirmarSenha("");
      setEtapa("carregando_verificacao");
    } catch (err) {
      setErroGeral(
        err instanceof Error
          ? err.message
          : "Não foi possível verificar o e-mail informado.",
      );
    } finally {
      setVerificandoEmail(false);
    }
  }

  async function handleAlterarSenha(e: React.FormEvent) {
    e.preventDefault();
    setErroGeral("");
    setErroNovaSenha("");
    setErroConfirmarSenha("");

    if (!usuarioEncontrado) {
      setErroGeral(
        "Sessão de recuperação expirada. Informe o e-mail novamente.",
      );
      setEtapa("informar_email");
      return;
    }

    if (!novaSenha || novaSenha.length < 6) {
      setErroNovaSenha("A nova senha deve ter pelo menos 6 caracteres.");
      return;
    }

    if (novaSenha !== confirmarSenha) {
      setErroConfirmarSenha("As senhas não coincidem.");
      return;
    }

    setSalvandoSenha(true);
    try {
      await atualizarUsuarioAPI(usuarioEncontrado.id, {
        senha: novaSenha,
      });
      setEtapa("concluido");
    } catch (err) {
      setErroGeral(
        err instanceof Error
          ? err.message
          : "Não foi possível alterar a senha.",
      );
    } finally {
      setSalvandoSenha(false);
    }
  }

  function resetarFluxo() {
    setEtapa("informar_email");
    setUsuarioEncontrado(null);
    setErroEmail("");
    setErroGeral("");
    setNovaSenha("");
    setConfirmarSenha("");
    setErroNovaSenha("");
    setErroConfirmarSenha("");
  }

  if (etapa === "carregando_verificacao") {
    return (
      <div role="status" aria-live="polite" className="py-4">
        <LogoRiseFit className="justify-start!" />

        <div className="mt-8 flex flex-col items-start gap-4">
          <div className="flex items-center gap-3">
            <span
              className="h-6 w-6 animate-spin rounded-full border-2 border-brand border-t-transparent"
              aria-hidden="true"
            />
            <h1 className="text-xl font-extrabold text-dark sm:text-2xl">
              Preparando redefinição de senha...
            </h1>
          </div>

          <p className="text-sm text-gray-500">
            Conta localizada para{" "}
            <strong className="font-semibold text-dark">
              {usuarioEncontrado?.email || email}
            </strong>
            . Aguarde alguns segundos para abrir o formulário de nova senha.
          </p>

          <div className="h-1.5 w-full overflow-hidden rounded-full bg-gray-200">
            <div className="h-full w-2/3 animate-pulse rounded-full bg-brand" />
          </div>
        </div>
      </div>
    );
  }

  if (etapa === "alterar_senha") {
    return (
      <>
        <LogoRiseFit className="justify-start!" />

        <h1 className="mt-6 text-2xl font-extrabold text-dark sm:text-3xl">
          Criar nova senha
        </h1>
        <p className="mt-2 text-sm text-gray-500">
          Conta:{" "}
          <strong className="font-semibold text-dark">
            {usuarioEncontrado?.email}
          </strong>
          . Defina sua nova senha abaixo.
        </p>

        <form
          onSubmit={handleAlterarSenha}
          noValidate
          className="mt-8 space-y-5"
        >
          <CampoFormulario
            id="nova-senha"
            rotulo="Nova senha"
            tipo="password"
            valor={novaSenha}
            placeholder="Digite a nova senha"
            autoComplete="new-password"
            aoMudar={(v) => {
              setNovaSenha(v);
              if (erroNovaSenha) setErroNovaSenha("");
            }}
            erro={erroNovaSenha}
          />

          <CampoFormulario
            id="confirmar-senha"
            rotulo="Confirmar nova senha"
            tipo="password"
            valor={confirmarSenha}
            placeholder="Repita a nova senha"
            autoComplete="new-password"
            aoMudar={(v) => {
              setConfirmarSenha(v);
              if (erroConfirmarSenha) setErroConfirmarSenha("");
            }}
            erro={erroConfirmarSenha}
          />

          {erroGeral && <AlertaErro>{erroGeral}</AlertaErro>}

          <BotaoAcesso carregando={salvandoSenha} textoCarregando="Salvando...">
            Salvar nova senha
          </BotaoAcesso>
        </form>

        <button
          type="button"
          onClick={resetarFluxo}
          className="mt-6 cursor-pointer text-sm font-medium text-brand hover:underline"
        >
          Informar outro e-mail
        </button>
      </>
    );
  }

  if (etapa === "concluido") {
    return (
      <div role="status">
        <PainelEstado
          embutido
          icone={<IconeEmail />}
          titulo="Senha alterada com sucesso"
          descricao={`A senha da conta ${usuarioEncontrado?.email || email} foi atualizada. Agora você já pode entrar com a nova senha.`}
          observacao="Fluxo de recuperação simulado sem envio de e-mail."
        >
          <BotaoLink href="/login" larguraTotal>
            Ir para o login
          </BotaoLink>
          <button
            type="button"
            onClick={resetarFluxo}
            className="cursor-pointer self-start text-sm font-medium text-brand hover:underline"
          >
            Alterar novamente
          </button>
        </PainelEstado>
      </div>
    );
  }

  return (
    <>
      <LogoRiseFit className="justify-start!" />

      <h1 className="mt-6 text-2xl font-extrabold text-dark sm:text-3xl">
        Esqueceu sua senha?
      </h1>
      <p className="mt-2 text-sm text-gray-500">
        Informe o e-mail cadastrado da sua conta para continuar e criar uma nova
        senha.
      </p>

      <form onSubmit={handleBuscarEmail} noValidate className="mt-8 space-y-5">
        <CampoFormulario
          id="email"
          rotulo="E-mail cadastrado"
          tipo="email"
          valor={email}
          placeholder="Digite seu e-mail"
          autoComplete="email"
          inputMode="email"
          aoMudar={(v) => {
            setEmail(v);
            if (erroEmail) setErroEmail("");
            if (erroGeral) setErroGeral("");
          }}
          erro={erroEmail}
        />

        {erroGeral && <AlertaErro>{erroGeral}</AlertaErro>}

        <BotaoAcesso
          carregando={verificandoEmail}
          textoCarregando="Verificando..."
        >
          Continuar
        </BotaoAcesso>
      </form>

      <Link
        href="/login"
        className="mt-6 inline-block text-sm font-medium text-brand hover:underline"
      >
        Voltar para login
      </Link>
    </>
  );
}
