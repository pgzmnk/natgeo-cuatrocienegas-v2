export interface TextContent {
    readonly subtitle: string;
    readonly title: string;
    readonly description: string;
}

export interface TextSection {
    readonly startFrame: number;
    readonly endFrame: number;
    readonly content: TextContent;
}

export interface TextItemGroup {
    readonly text_item: readonly TextItem[];
}

export interface TextItem {
    readonly start_frame: number;
    readonly end_frame: number;
    readonly subtitle: string;
    readonly title: string;
    readonly description: string;
}

export interface LoadingState {
    readonly loaded: number;
    readonly total: number;
    readonly isComplete: boolean;
    readonly hasError: boolean;
    readonly errorMessage: string;
} 