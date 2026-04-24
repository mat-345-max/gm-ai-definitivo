import { Component, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { FaqResponse } from '../models/faq.models';
import {
  ProductSuggestion,
  RecommendationResponse,
  RecommendationState,
  RecommendationStep
} from '../models/recommendation.models';
import { CatalogContextService } from '../services/catalog-context.service';
import { FaqService } from '../services/faq.service';
import { RecommendationService } from '../services/recommendation.service';

type HubTab = 'faq' | 'recommendation';
type ChatMessageRole = 'assistant' | 'user';

interface ChatMessage {
  role: ChatMessageRole;
  text: string;
}

const initialAssistantMessage =
  'Cuentame que componente buscas y agrega tu presupuesto en CLP. Sin presupuesto no puedo avanzar a la recomendacion.';

const budgetPromptMessage = 'Necesito tu presupuesto en CLP para continuar con la recomendacion.';

const rankDescriptions = [
  'Este es el mejor componente que te recomiendo.',
  'Este es el segundo componente que te recomiendo como alternativa fuerte.',
  'Este es el tercer componente que te recomiendo por si quieres otra opcion potente.',
  'Este es el cuarto componente que te recomiendo para comparar.',
  'Este es el quinto componente que te recomiendo como respaldo.'
];

const placeholderByStep: Record<RecommendationStep, string> = {
  initial: 'Ejemplo: quiero una grafica para jugar en 4k con 600000',
  category: 'Escribe el componente que buscas',
  brand: 'Escribe una marca o responde sin preferencia',
  use: 'Ejemplo: gaming, oficina, edicion, diseno grafico o general',
  priority: 'Elige: calidad, precio o calidad/precio',
  done: 'Describe una nueva necesidad para otra recomendacion'
};

const stepButtonLabel: Record<RecommendationStep, string> = {
  initial: 'Comenzar recomendacion',
  category: 'Confirmar componente',
  brand: 'Confirmar marca',
  use: 'Confirmar uso',
  priority: 'Generar recomendacion',
  done: 'Nueva consulta'
};

const removeDiacritics = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '');

const normalize = (value: string) => removeDiacritics(String(value || '')).toLowerCase().trim();

const parseBudgetValue = (value: string) => {
  const digits = String(value || '').replace(/\D/g, '');
  return digits ? Number.parseInt(digits, 10) : undefined;
};

const formatBudgetInput = (value: string) => {
  const parsedBudget = parseBudgetValue(value);
  return parsedBudget ? `$${parsedBudget.toLocaleString('es-CL')}` : '';
};

const formatBudgetDisplay = (budget?: number) =>
  budget ? `$${budget.toLocaleString('es-CL')}` : 'Presupuesto obligatorio';

const slideCopy = (product: ProductSuggestion, index: number) => ({
  title: product.rankLabel || `Recomendacion ${index + 1}`,
  subtitle: rankDescriptions[index] || `Esta es la recomendacion ${index + 1}.`,
  body: product.recommendationNote || 'Te la muestro como una opcion valida segun tu consulta.'
});

@Component({
  selector: 'app-ia-hub',
  templateUrl: './ia-hub.page.html',
  styleUrls: ['./ia-hub.page.scss']
})
export class IaHubPage implements OnInit {
  activeTab: HubTab = 'faq';

  faqForm!: FormGroup;
  faqResult: FaqResponse | null = null;
  loadingFaq = false;

  recommendationMessages: ChatMessage[] = [{ role: 'assistant', text: initialAssistantMessage }];
  recommendationDraft = '';
  recommendationBudget = '';
  budgetError = '';
  loadingRecommendation = false;
  currentStep: RecommendationStep = 'initial';
  conversationState: RecommendationState = { baseRequest: '' };
  quickOptions: string[] = [];
  suggestions: ProductSuggestion[] = [];
  activeSuggestionIndex = 0;

  constructor(
    private fb: FormBuilder,
    private catalogContextService: CatalogContextService,
    private faqService: FaqService,
    private recommendationService: RecommendationService
  ) {}

  ngOnInit(): void {
    this.faqForm = this.fb.group({
      pregunta: ['', Validators.required]
    });

    // Mantiene el mismo preload del FAQ original por si su backend
    // necesita productos fallback cuando falle la fuente principal.
    this.catalogContextService.getCatalog().subscribe({
      next: () => undefined,
      error: error => console.error('Error cargando catalogo para FAQ fallback:', error)
    });
  }

  changeTab(tab: HubTab): void {
    this.activeTab = tab;
  }

  get activeProduct(): ProductSuggestion | null {
    return this.suggestions[this.activeSuggestionIndex] || null;
  }

  get activeSlide() {
    return this.activeProduct ? slideCopy(this.activeProduct, this.activeSuggestionIndex) : null;
  }

  get recommendationSummaryChips(): string[] {
    const chips = [formatBudgetDisplay(this.conversationState.budget)];

    if (this.conversationState.category) {
      chips.push(this.conversationState.category);
    }

    if (this.conversationState.preferredBrand && !this.conversationState.anyBrand) {
      chips.push(this.conversationState.preferredBrand);
    }

    if (this.conversationState.anyBrand) {
      chips.push('Marcas generales');
    }

    if (this.conversationState.useCase) {
      chips.push(this.conversationState.useCase);
    }

    if (this.conversationState.priority) {
      chips.push(this.conversationState.priority);
    }

    return chips;
  }

  get recommendationPlaceholder(): string {
    return placeholderByStep[this.currentStep];
  }

  get recommendationButtonLabel(): string {
    return stepButtonLabel[this.currentStep];
  }

  get recommendationBudgetDisplay(): string {
    return formatBudgetDisplay(this.conversationState.budget);
  }

  onBudgetInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.recommendationBudget = formatBudgetInput(input?.value || '');

    if (parseBudgetValue(this.recommendationBudget)) {
      this.budgetError = '';
    }
  }

  resetFaq(): void {
    this.faqForm.reset({ pregunta: '' });
    this.faqResult = null;
  }

  resetRecommendationConversation(): void {
    this.recommendationMessages = [{ role: 'assistant', text: initialAssistantMessage }];
    this.recommendationDraft = '';
    this.recommendationBudget = '';
    this.budgetError = '';
    this.currentStep = 'initial';
    this.conversationState = { baseRequest: '' };
    this.quickOptions = [];
    this.suggestions = [];
    this.activeSuggestionIndex = 0;
  }

  submitFaq(): void {
    if (this.faqForm.invalid) {
      this.faqForm.markAllAsTouched();
      return;
    }

    this.loadingFaq = true;
    this.faqResult = null;

    console.log('GM FAQ USER ACTION =>', {
      pregunta: this.faqForm.value.pregunta
    });

    this.faqService.askFaq({
      mode: 'faq',
      usuario: this.usuario,
      pregunta: this.faqForm.value.pregunta,
      productos: []
    }).subscribe({
      next: response => {
        this.faqResult = response;
        this.loadingFaq = false;
      },
      error: error => {
        console.error(error);
        this.loadingFaq = false;
        alert('No fue posible responder la consulta FAQ.');
      }
    });
  }

  submitRecommendationForm(): void {
    if (this.currentStep === 'done') {
      this.resetRecommendationConversation();
      return;
    }

    void this.submitRecommendationMessage(this.recommendationDraft);
  }

  submitRecommendationQuickOption(option: string): void {
    console.log('GM REC QUICK OPTION =>', {
      option,
      currentStep: this.currentStep
    });
    void this.submitRecommendationMessage(option);
  }

  previousSuggestion(): void {
    if (this.suggestions.length <= 1) return;
    this.activeSuggestionIndex =
      this.activeSuggestionIndex === 0 ? this.suggestions.length - 1 : this.activeSuggestionIndex - 1;
  }

  nextSuggestion(): void {
    if (this.suggestions.length <= 1) return;
    this.activeSuggestionIndex =
      this.activeSuggestionIndex === this.suggestions.length - 1 ? 0 : this.activeSuggestionIndex + 1;
  }

  selectSuggestion(index: number): void {
    this.activeSuggestionIndex = index;
  }

  private async submitRecommendationMessage(rawText: string): Promise<void> {
    const text = String(rawText || '').trim();
    if (!text) return;

    const resolvedBudget = this.conversationState.budget ?? parseBudgetValue(this.recommendationBudget);

    console.log('GM REC USER ACTION =>', {
      message: text,
      budget: resolvedBudget,
      step: this.currentStep,
      state: this.conversationState
    });

    if (this.currentStep === 'initial' && (!resolvedBudget || resolvedBudget <= 0)) {
      this.budgetError = 'Debes ingresar tu presupuesto en CLP para continuar.';

      const lastMessage = this.recommendationMessages[this.recommendationMessages.length - 1];
      if (!lastMessage || lastMessage.text !== budgetPromptMessage) {
        this.recommendationMessages = [...this.recommendationMessages, { role: 'assistant', text: budgetPromptMessage }];
      }
      return;
    }

    this.loadingRecommendation = true;
    this.budgetError = '';
    this.recommendationMessages = [...this.recommendationMessages, { role: 'user', text }];

    this.recommendationService.getRecommendation({
      message: text,
      budget: resolvedBudget,
      step: this.currentStep,
      state: this.currentStep === 'initial' ? undefined : this.conversationState
    }).subscribe({
      next: (response: RecommendationResponse) => {
        this.recommendationMessages = [
          ...this.recommendationMessages,
          { role: 'assistant', text: response.answer || 'No pude responder en este intento.' }
        ];

        this.conversationState = response.state;
        this.currentStep = response.nextStep || 'done';
        this.quickOptions = response.quickOptions || [];
        this.suggestions = response.mode === 'result' ? response.suggestions || [] : [];
        this.activeSuggestionIndex = 0;
        this.recommendationDraft = '';
        this.loadingRecommendation = false;

        console.log('GM REC UI RESULT =>', {
          nextStep: response.nextStep,
          state: response.state,
          suggestions: response.suggestions
        });
      },
      error: error => {
        console.error(error);
        this.loadingRecommendation = false;
        alert('No fue posible generar la recomendacion.');
      }
    });
  }

  private get usuario() {
    return {
      correo: sessionStorage.getItem('correo') || 'demo@gmcomponents.cl',
      nombre: sessionStorage.getItem('nombre') || 'Usuario Demo',
      rol: 'cliente' as const
    };
  }
}
