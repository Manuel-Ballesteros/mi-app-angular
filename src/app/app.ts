import { Component, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

type Rol = 'uniformado' | 'apoyo' | 'mando';
type VistaUniformado = 'inicio' | 'autochequeo' | 'resultado' | 'capsula' | 'apoyo';
type EstadoSemaforo = 'Verde' | 'Amarillo' | 'Rojo';

interface CasoApoyo {
  id: string;
  tipo: 'Alerta Roja' | 'Solicitud Directa';
  fecha: string;
  estado: 'Pendiente de Contacto' | 'En Seguimiento' | 'Cerrado';
  contactoOperativo: string;
  historial: string[];
}

interface UnidadTactica {
  nombre: string;
  casos: number;
}

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './app.html',
  styleUrl: './app.css'
})
export class App {
  rolActivo = signal<Rol>('uniformado');

  // --- ESTADO UNIFORMADO ---
  vistaUniformado = signal<VistaUniformado>('inicio');
  modoOffline = signal<boolean>(false);
  pasoActual = signal<number>(0);
  respuestas = signal<number[]>([0, 0, 0, 0, 0]);
  canalApoyoSeleccionado = signal<'Par de apoyo' | 'Psicología (DISAN)'>('Par de apoyo');
  solicitudEnviada = signal<boolean>(false);

  // Audio simulado (5:00 = 300 segundos)
  reproduciendo = signal<boolean>(false);
  segundosRestantes = signal<number>(300);
  private intervaloAudio: any = null;

  preguntas = [
    '1. ¿Qué nivel de agotamiento físico o mental sientes al finalizar tu turno?',
    '2. ¿Qué tan difícil te ha resultado conciliar el sueño o descansar recientemente?',
    '3. ¿Con qué frecuencia sientes tensión, irritabilidad o sobrecarga emocional?',
    '4. ¿Sientes que te cuesta concentrarte en tus labores habituales?',
    '5. ¿Qué tanto sientes que necesitas hablar con alguien o recibir acompañamiento?'
  ];

  puntajeTotal = computed(() => this.respuestas().reduce((acc, v) => acc + v, 0));

  resultadoSemaforo = computed<EstadoSemaforo>(() => {
    const total = this.puntajeTotal();
    if (total <= 3) return 'Verde';
    if (total <= 7) return 'Amarillo';
    return 'Rojo';
  });

  tiempoFormateado = computed(() => {
    const min = Math.floor(this.segundosRestantes() / 60).toString().padStart(2, '0');
    const sec = (this.segundosRestantes() % 60).toString().padStart(2, '0');
    return `${min}:${sec}`;
  });

  // --- ESTADO PAR DE APOYO / DISAN ---
  casos = signal<CasoApoyo[]>([
    {
      id: '#U-85491',
      tipo: 'Alerta Roja',
      fecha: '25/11/2026 14:10',
      estado: 'Pendiente de Contacto',
      contactoOperativo: 'Ext. Operativa 4412 · Canal Seguro',
      historial: ['25/11 - Alerta generada automáticamente por Autochequeo Rojo']
    },
    {
      id: '#U-73920',
      tipo: 'Solicitud Directa',
      fecha: '25/11/2026 11:35',
      estado: 'En Seguimiento',
      contactoOperativo: 'Ext. Operativa 3190 · Canal Seguro',
      historial: [
        '25/11 - Solicitud de apoyo recibida vía App',
        '25/11 - Primer contacto realizado por Par de Apoyo'
      ]
    },
    {
      id: '#U-61044',
      tipo: 'Alerta Roja',
      fecha: '24/11/2026 19:20',
      estado: 'En Seguimiento',
      contactoOperativo: 'Ext. Operativa 2804 · Canal Seguro',
      historial: ['24/11 - Remisión confidencial asignada a Psicología DISAN']
    }
  ]);

  casoSeleccionadoId = signal<string>('#U-85491');
  notaSeguimiento = signal<string>('');

  casoActivo = computed(() =>
    this.casos().find(c => c.id === this.casoSeleccionadoId()) ?? this.casos()[0]
  );

  // --- ESTADO MANDO INSTITUCIONAL (RF-04: mínimo 10 casos por celda) ---
  filtroRegion = signal<string>('Todas');
  unidadesTacticas = signal<UnidadTactica[]>([
    { nombre: 'Unidad Alfa', casos: 7 },      // < 10 -> debe ocultarse
    { nombre: 'Unidad Bravo', casos: 15 },    // >= 10 -> visible
    { nombre: 'Unidad Charlie', casos: 42 },  // >= 10 -> visible
    { nombre: 'Unidad Delta', casos: 4 }      // < 10 -> debe ocultarse
  ]);

  // Métodos Uniformado
  seleccionarRespuesta(valor: number) {
    const copia = [...this.respuestas()];
    copia[this.pasoActual()] = valor;
    this.respuestas.set(copia);
  }

  siguientePaso() {
    if (this.pasoActual() < 4) {
      this.pasoActual.update(p => p + 1);
    } else {
      this.vistaUniformado.set('resultado');
    }
  }

  anteriorPaso() {
    if (this.pasoActual() > 0) {
      this.pasoActual.update(p => p - 1);
    }
  }

  reiniciarAutochequeo() {
    this.respuestas.set([0, 0, 0, 0, 0]);
    this.pasoActual.set(0);
    this.vistaUniformado.set('autochequeo');
  }

  toggleAudio() {
    if (this.reproduciendo()) {
      clearInterval(this.intervaloAudio);
      this.reproduciendo.set(false);
    } else {
      this.reproduciendo.set(true);
      this.intervaloAudio = setInterval(() => {
        if (this.segundosRestantes() > 0) {
          this.segundosRestantes.update(s => s - 1);
        } else {
          clearInterval(this.intervaloAudio);
          this.reproduciendo.set(false);
        }
      }, 1000);
    }
  }

  confirmarApoyo() {
    const nuevoId = `#U-${Math.floor(10000 + Math.random() * 89999)}`;
    const nuevoCaso: CasoApoyo = {
      id: nuevoId,
      tipo: this.resultadoSemaforo() === 'Rojo' ? 'Alerta Roja' : 'Solicitud Directa',
      fecha: 'Hoy · Ahora',
      estado: 'Pendiente de Contacto',
      contactoOperativo: 'Canal Cifrado DISAN/Par',
      historial: [`Solicitud enviada hacia ${this.canalApoyoSeleccionado()}`]
    };
    this.casos.update(lista => [nuevoCaso, ...lista]);
    this.casoSeleccionadoId.set(nuevoId);
    this.solicitudEnviada.set(true);
  }

  // Métodos Apoyo / DISAN
  registrarSeguimiento() {
    const texto = this.notaSeguimiento().trim();
    if (!texto) return;
    const idActual = this.casoActivo().id;
    this.casos.update(lista =>
      lista.map(c =>
        c.id === idActual
          ? {
              ...c,
              estado: 'En Seguimiento',
              historial: [...c.historial, `Hoy - ${texto}`]
            }
          : c
      )
    );
    this.notaSeguimiento.set('');
  }

  cerrarCasoActual() {
    const idActual = this.casoActivo().id;
    this.casos.update(lista =>
      lista.map(c =>
        c.id === idActual
          ? { ...c, estado: 'Cerrado', historial: [...c.historial, 'Hoy - Caso cerrado'] }
          : c
      )
    );
  }
}