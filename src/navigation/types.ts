import { NavigatorScreenParams } from '@react-navigation/native';
import { Commitment, PendingEvidence } from '../types/sgr';

export type HomeStackParamList = {
  HomeMain: undefined;
  DelegationSummary: undefined;
};

export type CommitmentsStackParamList = {
  CommitmentsList: undefined;
  CommitmentDetail: {
    commitmentId: string;
    initialCommitment?: Commitment;
  };
  SubmitEvidence:
    | {
        commitment?: Commitment;
      }
    | undefined;
};

export type ReviewStackParamList = {
  ReviewQueue: undefined;
  EvidenceReviewDetail: {
    evidenceId: string;
    initialEvidence?: PendingEvidence;
  };
};

export type MainTabParamList = {
  HomeTab: NavigatorScreenParams<HomeStackParamList> | undefined;
  CommitmentsTab: NavigatorScreenParams<CommitmentsStackParamList> | undefined;
  UploadEvidenceTab: undefined;
  ReviewTab: NavigatorScreenParams<ReviewStackParamList> | undefined;
  ProfileTab: undefined;
};
