import {getFirestore, type Firestore} from 'firebase-admin/firestore';
import {normalizeUsPhone, type TwilioConfig} from '../revisions/notifications.js';
import {hash} from './models.js';

/** STOP applies to a sender/recipient pair across offices and SMS purposes. */
export async function smsOptedOut(config: TwilioConfig, phone: string, db: Firestore = getFirestore()): Promise<boolean> {
  let sender = config.from;
  if (!sender) {
    // All production factories use the same fixed agency credential secret.
    // For a Messaging Service, setup records its reviewed receiving number.
    const office = (await db.collection('workspaceSettings').doc('owner').get()).data()?.officeId;
    if (!office) return false;
    sender = (await db.collection('communicationsOffices').doc(office).collection('settings').doc('office').get()).data()?.senderNumber;
  }
  if (!sender) return false;
  const id = hash(normalizeUsPhone(sender), normalizeUsPhone(phone));
  return (await db.collection('communicationsSmsPreferences').doc(id).get()).data()?.optedOut === true;
}
