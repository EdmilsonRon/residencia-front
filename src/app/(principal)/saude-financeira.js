import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { financeiroApi } from '../../services/api';

function obterCorClassificacao(classificacao) {
  const upper = String(classificacao || '').toUpperCase();
  if (upper === 'EXCELENTE' || upper === 'BOA') {
    return { cor: '#238B45', fundo: '#E4F5E9' };
  }
  if (upper === 'ATENCAO' || upper === 'ATENÇÃO') {
    return { cor: '#C47A16', fundo: '#FFF0DD' };
  }
  return { cor: '#D92344', fundo: '#FCE8E6' };
}

export default function SaudeFinanceira() {
  const [dados, setDados] = useState(null);
  const [carregando, setCarregando] = useState(true);
  const [recalculando, setRecalculando] = useState(false);
  const [erro, setErro] = useState('');

  const consultar = useCallback(async () => {
    setCarregando(true);
    setErro('');
    try {
      const resposta = await financeiroApi.getSaudeFinanceira();
      setDados(resposta);
    } catch (e) {
      setErro(e.message || 'Não foi possível consultar a saúde financeira.');
    } finally {
      setCarregando(false);
    }
  }, []);

  useEffect(() => {
    consultar();
  }, [consultar]);

  async function recalcular() {
    setRecalculando(true);
    setErro('');
    try {
      const resposta = await financeiroApi.recalcularSaudeFinanceira();
      setDados(resposta);
    } catch (e) {
      setErro(e.message || 'Não foi possível recalcular a pontuação.');
    } finally {
      setRecalculando(false);
    }
  }

  const estiloBadge = obterCorClassificacao(dados?.classificacao);

  return (
    <ScrollView
      style={estilos.container}
      contentContainerStyle={estilos.conteudo}
      showsVerticalScrollIndicator={false}
    >
      <View style={estilos.cabecalho}>
        <View>
          <Text style={estilos.subtitulo}>Diagnóstico do seu perfil</Text>
          <Text style={estilos.titulo}>Saúde financeira</Text>
        </View>

        <TouchableOpacity
          style={estilos.botaoRecalcular}
          onPress={recalcular}
          disabled={recalculando || carregando}
          activeOpacity={0.8}
        >
          <Ionicons name="refresh-outline" size={18} color="#FFFFFF" />
          <Text style={estilos.textoBotao}>
            {recalculando ? 'Calculando...' : 'Recalcular'}
          </Text>
        </TouchableOpacity>
      </View>

      {carregando ? (
        <View style={estilos.centro}>
          <ActivityIndicator size="large" color="#D92344" />
          <Text style={estilos.textoSecundario}>Analisando indicadores...</Text>
        </View>
      ) : erro ? (
        <View style={estilos.caixaErro}>
          <Text style={estilos.textoErro}>{erro}</Text>
          <TouchableOpacity style={estilos.botaoTentar} onPress={consultar}>
            <Text style={estilos.textoBotao}>Tentar novamente</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <View style={estilos.cartaoPrincipal}>
          <Text style={estilos.rotuloPontuacao}>Pontuação atual</Text>
          <Text style={estilos.valorPontuacao}>
            {dados?.pontuacao ?? '--'}
          </Text>

          <View
            style={[
              estilos.badgeClassificacao,
              { backgroundColor: estiloBadge.fundo },
            ]}
          >
            <Text style={[estilos.textoClassificacao, { color: estiloBadge.cor }]}>
              {dados?.classificacao || 'SEM CLASSIFICAÇÃO'}
            </Text>
          </View>

          {dados?.mensagemAnalise ? (
            <Text style={estilos.mensagemAnalise}>{dados.mensagemAnalise}</Text>
          ) : null}

          {dados?.dataCalculo ? (
            <Text style={estilos.dataCalculo}>
              Último cálculo: {dados.dataCalculo}
            </Text>
          ) : null}
        </View>
      )}
    </ScrollView>
  );
}

const estilos = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFFFFF' },
  conteudo: { padding: 20, paddingBottom: 32 },
  cabecalho: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 24,
  },
  subtitulo: { fontSize: 12, color: '#888888' },
  titulo: { fontSize: 25, fontWeight: '800', color: '#252525' },
  botaoRecalcular: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#D92344',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
  },
  textoBotao: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  centro: { alignItems: 'center', paddingVertical: 40, gap: 10 },
  textoSecundario: { fontSize: 13, color: '#777777' },
  caixaErro: {
    backgroundColor: '#FCE8E6',
    borderRadius: 14,
    padding: 16,
    alignItems: 'center',
    gap: 10,
  },
  textoErro: { color: '#D92344', fontSize: 13, fontWeight: '600', textAlign: 'center' },
  botaoTentar: {
    backgroundColor: '#D92344',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
  },
  cartaoPrincipal: {
    borderWidth: 1,
    borderColor: '#EEEEEE',
    borderRadius: 20,
    padding: 24,
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
  },
  rotuloPontuacao: { fontSize: 13, color: '#777777', fontWeight: '600' },
  valorPontuacao: {
    fontSize: 48,
    fontWeight: '800',
    color: '#252525',
    marginVertical: 8,
  },
  badgeClassificacao: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 99,
    marginBottom: 16,
  },
  textoClassificacao: { fontSize: 12, fontWeight: '800' },
  mensagemAnalise: {
    fontSize: 14,
    color: '#444444',
    textAlign: 'center',
    lineHeight: 20,
  },
  dataCalculo: { fontSize: 11, color: '#999999', marginTop: 14 },
});