import type { RoundTemplate } from './types';

/**
 * The round templates for Eavesdrop's gossip, five per role. Each template is one round: six
 * whispered lines and its questions. The slots (`{object}`, `{cleared1}` and the rest) are filled
 * per game, so every line has to read naturally for every suspect, object and time. Rounds must
 * stand on their own, because any template of a role can follow any template of the role before.
 */
export const STORY_TEMPLATES: readonly RoundTemplate[] = [
  {
    id: 'news-1',
    role: 'news',
    lines: [
      { speaker: 'truffle', text: 'Big news by the barn today!' },
      { speaker: 'pip', text: 'Mud and news, I love both!' },
      { speaker: 'truffle', text: 'The farmer has lost his {object}!' },
      { speaker: 'pip', text: 'Gasp! When did he see his {object} last?' },
      { speaker: 'truffle', text: 'He saw his {object} {time}, I heard.' },
      { speaker: 'pip', text: 'Oh my, the farmer sang off key again!' },
    ],
    questions: [
      { ask: 'What did the farmer lose?', answer: 'object' },
      { ask: 'When did he last see his {object}?', answer: 'time' },
    ],
  },
  {
    id: 'news-2',
    role: 'news',
    lines: [
      { speaker: 'pip', text: 'Has anyone seen his {object}?' },
      { speaker: 'truffle', text: 'Nobody! The farmer is in a flap.' },
      { speaker: 'pip', text: 'Gasp! Did he lose his {object} today?' },
      { speaker: 'truffle', text: 'He had his {object} {time}, I think.' },
      { speaker: 'pip', text: 'Goodness, the turnips are huge this year!' },
      { speaker: 'truffle', text: 'Quiet now, someone is coming!' },
    ],
    questions: [
      { ask: 'What did the farmer lose?', answer: 'object' },
      { ask: 'When did he last see his {object}?', answer: 'time' },
    ],
  },
  {
    id: 'news-3',
    role: 'news',
    lines: [
      { speaker: 'truffle', text: 'Gather round, the mud is deep today!' },
      { speaker: 'pip', text: 'Oh, what is the news?' },
      { speaker: 'truffle', text: 'The farmer is missing his {object}!' },
      { speaker: 'pip', text: 'No! Where did he leave his {object}?' },
      { speaker: 'truffle', text: 'He saw his {object} {time}, I heard.' },
      { speaker: 'pip', text: 'Do not tell, but the turnips are sweet!' },
    ],
    questions: [
      { ask: 'What did the farmer lose?', answer: 'object' },
      { ask: 'When did he last see his {object}?', answer: 'time' },
    ],
  },
  {
    id: 'news-4',
    role: 'news',
    lines: [
      { speaker: 'pip', text: 'Is the farmer cross again?' },
      { speaker: 'truffle', text: 'Cross? He is beside himself!' },
      { speaker: 'pip', text: 'What is missing this time?' },
      { speaker: 'truffle', text: 'His {object}, that is what. Gone!' },
      { speaker: 'pip', text: 'Gasp! When did he see the {object} last?' },
      { speaker: 'truffle', text: 'He saw the {object} {time}, I think.' },
    ],
    questions: [
      { ask: 'What did the farmer lose?', answer: 'object' },
      { ask: 'When did he last see his {object}?', answer: 'time' },
    ],
  },
  {
    id: 'news-5',
    role: 'news',
    lines: [
      { speaker: 'truffle', text: 'Oh, the radishes are so juicy this year!' },
      { speaker: 'pip', text: 'Yes, yes, but what about the farmer?' },
      { speaker: 'truffle', text: 'He is cross, his {object} went missing!' },
      { speaker: 'pip', text: 'Missing? Since when?' },
      { speaker: 'truffle', text: 'He last saw his {object} {time}.' },
      { speaker: 'pip', text: 'Gasp! The carrots are gone too!' },
    ],
    questions: [
      { ask: 'What did the farmer lose?', answer: 'object' },
      { ask: 'When did he last see his {object}?', answer: 'time' },
    ],
  },
  {
    id: 'alibi-1',
    role: 'alibi',
    lines: [
      { speaker: 'truffle', text: 'Let us check who was near the hay.' },
      { speaker: 'pip', text: 'Who could have done such a thing?' },
      { speaker: 'truffle', text: '{Cleared1} was {cleared1Haunt}.' },
      { speaker: 'pip', text: 'Really? Was that all day long?' },
      { speaker: 'truffle', text: 'Yes, {cleared2} was {cleared2Haunt}.' },
      { speaker: 'pip', text: 'Then neither one went near the hay!' },
    ],
    questions: [
      { ask: 'Where was {cleared1} all day?', answer: 'cleared1Haunt' },
      { ask: 'Who was {cleared2Haunt}?', answer: 'cleared2' },
    ],
  },
  {
    id: 'alibi-2',
    role: 'alibi',
    lines: [
      { speaker: 'pip', text: 'Is there news about the hay?' },
      { speaker: 'truffle', text: 'I checked on all the animals today.' },
      { speaker: 'pip', text: 'Where was {cleared1} all day, though?' },
      { speaker: 'truffle', text: '{Cleared1} was {cleared1Haunt}.' },
      { speaker: 'pip', text: 'Then cross that one off the list!' },
      { speaker: 'truffle', text: '{Cleared2} stayed {cleared2Haunt}, honest!' },
    ],
    questions: [
      { ask: 'Where was {cleared1} all day?', answer: 'cleared1Haunt' },
      { ask: 'Who was {cleared2Haunt}?', answer: 'cleared2' },
    ],
  },
  {
    id: 'alibi-3',
    role: 'alibi',
    lines: [
      { speaker: 'truffle', text: 'Hush now, listen closely.' },
      { speaker: 'pip', text: 'I am listening, I promise!' },
      { speaker: 'truffle', text: '{Cleared1} was {cleared1Haunt}.' },
      { speaker: 'pip', text: 'The whole day? Goodness!' },
      { speaker: 'truffle', text: 'I saw {cleared1} there myself.' },
      { speaker: 'pip', text: '{Cleared2} was {cleared2Haunt}, too!' },
    ],
    questions: [
      { ask: 'Where was {cleared1} all day?', answer: 'cleared1Haunt' },
      { ask: 'Who was {cleared2Haunt}?', answer: 'cleared2' },
    ],
  },
  {
    id: 'alibi-4',
    role: 'alibi',
    lines: [
      { speaker: 'pip', text: 'Is the farmer still cross?' },
      { speaker: 'truffle', text: 'Very cross, and the mud is deep.' },
      { speaker: 'pip', text: 'Who was near the hay, then?' },
      { speaker: 'truffle', text: '{Cleared1} was {cleared1Haunt}.' },
      { speaker: 'pip', text: 'All day? Really?' },
      { speaker: 'truffle', text: 'Yes, {cleared2} was {cleared2Haunt}.' },
    ],
    questions: [
      { ask: 'Where was {cleared1} all day?', answer: 'cleared1Haunt' },
      { ask: 'Who was {cleared2Haunt}?', answer: 'cleared2' },
    ],
  },
  {
    id: 'alibi-5',
    role: 'alibi',
    lines: [
      { speaker: 'truffle', text: 'Gather round, I have the list!' },
      { speaker: 'pip', text: 'Read the list, read the list!' },
      { speaker: 'truffle', text: '{Cleared1} was {cleared1Haunt}.' },
      { speaker: 'pip', text: 'Good heavens, all day long?' },
      { speaker: 'truffle', text: 'Yes, all day long, I am sure.' },
      { speaker: 'pip', text: 'And {cleared2} was {cleared2Haunt}!' },
    ],
    questions: [
      { ask: 'Where was {cleared1} all day?', answer: 'cleared1Haunt' },
      { ask: 'Who was {cleared2Haunt}?', answer: 'cleared2' },
    ],
  },
  {
    id: 'clue-1',
    role: 'clue',
    lines: [
      { speaker: 'truffle', text: 'Hush, this is serious business!' },
      { speaker: 'pip', text: 'Oh my, I am all ears!' },
      { speaker: 'truffle', text: 'I found {culpritTrace}!' },
      { speaker: 'pip', text: 'Gasp! Where, exactly?' },
      { speaker: 'truffle', text: 'By the hay, where the {object} vanished!' },
      { speaker: 'pip', text: 'Oh dear, the farmer will be so cross!' },
    ],
    questions: [
      { ask: 'What did Truffle find by the hay?', answer: 'culpritTrace' },
      { ask: 'What did the farmer lose?', answer: 'object' },
    ],
  },
  {
    id: 'clue-2',
    role: 'clue',
    lines: [
      { speaker: 'pip', text: 'What did you find? Tell me!' },
      { speaker: 'truffle', text: 'Look, I found {culpritTrace}!' },
      { speaker: 'pip', text: 'No! Where, exactly?' },
      { speaker: 'truffle', text: 'By the hay, where the {object} vanished!' },
      { speaker: 'pip', text: 'Oh my, the mud is everywhere!' },
      { speaker: 'truffle', text: 'Hush, not one word, you hear?' },
    ],
    questions: [
      { ask: 'What did Truffle find by the hay?', answer: 'culpritTrace' },
      { ask: 'What did the farmer lose?', answer: 'object' },
    ],
  },
  {
    id: 'clue-3',
    role: 'clue',
    lines: [
      { speaker: 'truffle', text: 'Oh, the mud is so thick today!' },
      { speaker: 'pip', text: 'Forget the mud! What did you find?' },
      { speaker: 'truffle', text: 'Look! There is {culpritTrace}!' },
      { speaker: 'pip', text: 'Where, exactly? Tell me!' },
      { speaker: 'truffle', text: 'Where his {object} vanished, by the hay!' },
      { speaker: 'pip', text: 'Now that is a clue for certain!' },
    ],
    questions: [
      { ask: 'What did Truffle find by the hay?', answer: 'culpritTrace' },
      { ask: 'What did the farmer lose?', answer: 'object' },
    ],
  },
  {
    id: 'clue-4',
    role: 'clue',
    lines: [
      { speaker: 'pip', text: 'Tell me the big news, quick!' },
      { speaker: 'truffle', text: 'Guess what I found!' },
      { speaker: 'pip', text: 'What? Tell me!' },
      { speaker: 'truffle', text: 'By the hay, {culpritTrace}!' },
      { speaker: 'pip', text: 'Right where his {object} vanished?' },
      { speaker: 'truffle', text: 'Exactly! I am not saying another word!' },
    ],
    questions: [
      { ask: 'What did Truffle find by the hay?', answer: 'culpritTrace' },
      { ask: 'What did the farmer lose?', answer: 'object' },
    ],
  },
  {
    id: 'clue-5',
    role: 'clue',
    lines: [
      { speaker: 'truffle', text: 'Ahem. Gather close, this is serious.' },
      { speaker: 'pip', text: 'Oh, my heart is pounding!' },
      { speaker: 'truffle', text: 'The {object} vanished right by the hay.' },
      { speaker: 'pip', text: 'Who would do such a thing?' },
      { speaker: 'truffle', text: 'I found {culpritTrace}!' },
      { speaker: 'pip', text: 'Gasp! A clue, for sure!' },
    ],
    questions: [
      { ask: 'What did Truffle find by the hay?', answer: 'culpritTrace' },
      { ask: 'What did the farmer lose?', answer: 'object' },
    ],
  },
  {
    id: 'sighting-1',
    role: 'sighting',
    lines: [
      { speaker: 'truffle', text: 'Hush now, any news from you?' },
      { speaker: 'pip', text: 'Yes! I heard {culpritSound} by the hay!' },
      { speaker: 'truffle', text: 'No! Are you sure?' },
      { speaker: 'pip', text: 'Sure as mud is muddy!' },
      { speaker: 'truffle', text: 'And what time was that?' },
      { speaker: 'pip', text: 'Just {seenTime}, right by the hay!' },
    ],
    questions: [
      { ask: 'What did Pip hear?', answer: 'culpritSound' },
      { ask: 'When did Pip hear it?', answer: 'seenTime' },
    ],
  },
  {
    id: 'sighting-2',
    role: 'sighting',
    lines: [
      { speaker: 'truffle', text: 'Did you hear anything at all?' },
      { speaker: 'pip', text: 'Yes, but you must not tell.' },
      { speaker: 'truffle', text: 'Tell me! I can keep a secret.' },
      { speaker: 'pip', text: 'I heard {culpritSound} down by the hay.' },
      { speaker: 'truffle', text: 'Goodness! What time was that?' },
      { speaker: 'pip', text: 'It was {seenTime}, sharp!' },
    ],
    questions: [
      { ask: 'What did Pip hear?', answer: 'culpritSound' },
      { ask: 'When did Pip hear it?', answer: 'seenTime' },
    ],
  },
  {
    id: 'sighting-3',
    role: 'sighting',
    lines: [
      { speaker: 'truffle', text: 'Ugh, this mud gets everywhere!' },
      { speaker: 'pip', text: 'Forget the mud, I heard something!' },
      { speaker: 'truffle', text: 'Heard what? Tell me!' },
      { speaker: 'pip', text: 'Somebody made {culpritSound} by the hay!' },
      { speaker: 'truffle', text: 'When was that?' },
      { speaker: 'pip', text: 'Right {seenTime}, I am sure!' },
    ],
    questions: [
      { ask: 'What did Pip hear?', answer: 'culpritSound' },
      { ask: 'When did Pip hear it?', answer: 'seenTime' },
    ],
  },
  {
    id: 'sighting-4',
    role: 'sighting',
    lines: [
      { speaker: 'pip', text: 'Mud up to my knees, I am stuck!' },
      { speaker: 'truffle', text: 'Oh, pull yourself out and talk!' },
      { speaker: 'pip', text: 'I heard {culpritSound} out there.' },
      { speaker: 'truffle', text: 'Was the sound near the hay?' },
      { speaker: 'pip', text: 'By the hay, {seenTime}, I promise!' },
      { speaker: 'truffle', text: 'Not one word to anybody!' },
    ],
    questions: [
      { ask: 'What did Pip hear?', answer: 'culpritSound' },
      { ask: 'When did Pip hear it?', answer: 'seenTime' },
    ],
  },
  {
    id: 'sighting-5',
    role: 'sighting',
    lines: [
      { speaker: 'truffle', text: 'Look at all this mud today!' },
      { speaker: 'pip', text: 'Never mind the mud, listen!' },
      { speaker: 'truffle', text: 'I am listening. What did you hear?' },
      { speaker: 'pip', text: 'I heard {culpritSound} out by the hay.' },
      { speaker: 'truffle', text: 'And at what time, do you think?' },
      { speaker: 'pip', text: 'Right {seenTime}, I am certain!' },
    ],
    questions: [
      { ask: 'What did Pip hear?', answer: 'culpritSound' },
      { ask: 'When did Pip hear it?', answer: 'seenTime' },
    ],
  },
  {
    id: 'reveal-1',
    role: 'reveal',
    lines: [
      { speaker: 'truffle', text: 'I almost said the name!' },
      { speaker: 'pip', text: 'Tell me! Say the name!' },
      { speaker: 'truffle', text: 'I cannot, I gave my word.' },
      { speaker: 'pip', text: 'Then give me a hint, just one!' },
      { speaker: 'truffle', text: 'Someone who loves {culpritSnack}!' },
      { speaker: 'pip', text: 'Oh! Then my lips are sealed, too!' },
    ],
    questions: [{ ask: 'What does the one who did it love to eat?', answer: 'culpritSnack' }],
  },
  {
    id: 'reveal-2',
    role: 'reveal',
    lines: [
      { speaker: 'pip', text: 'Tell me the name, please!' },
      { speaker: 'truffle', text: 'No names, not one, not today!' },
      { speaker: 'pip', text: 'Oh, but I think I know!' },
      { speaker: 'truffle', text: 'Do not make me say more.' },
      { speaker: 'pip', text: 'Look for whoever sits {culpritHaunt}!' },
      { speaker: 'truffle', text: 'Oh my! I will not say a word!' },
    ],
    questions: [{ ask: 'Where does the one who did it stay?', answer: 'culpritHaunt' }],
  },
  {
    id: 'reveal-3',
    role: 'reveal',
    lines: [
      { speaker: 'truffle', text: 'Oh, I know a secret, a big one!' },
      { speaker: 'pip', text: 'Tell me! Who could be so sneaky?' },
      { speaker: 'truffle', text: 'The one who did it loves {culpritSnack}.' },
      { speaker: 'pip', text: 'Goodness! Who loves such things?' },
      { speaker: 'truffle', text: 'Not another word, not one!' },
      { speaker: 'pip', text: 'Our lips are sealed, cross my heart.' },
    ],
    questions: [{ ask: 'What does the one who did it love to eat?', answer: 'culpritSnack' }],
  },
  {
    id: 'reveal-4',
    role: 'reveal',
    lines: [
      { speaker: 'pip', text: 'Who did this? Oh my!' },
      { speaker: 'truffle', text: 'I will not say, not even a whisper.' },
      { speaker: 'pip', text: 'Please, please, please!' },
      { speaker: 'truffle', text: 'Here is a hint: think {culpritSnack}!' },
      { speaker: 'pip', text: 'Oh! Then I know, I know!' },
      { speaker: 'truffle', text: 'Hush, do not give the secret away!' },
    ],
    questions: [{ ask: 'What does the one who did it love to eat?', answer: 'culpritSnack' }],
  },
  {
    id: 'reveal-5',
    role: 'reveal',
    lines: [
      { speaker: 'truffle', text: 'Ahem. The farmer must never know.' },
      { speaker: 'pip', text: 'Know what? Tell me everything!' },
      { speaker: 'truffle', text: 'Only two of us know the truth.' },
      { speaker: 'pip', text: 'Then whisper the truth, please!' },
      { speaker: 'truffle', text: 'Look {culpritHaunt}, that is all!' },
      { speaker: 'pip', text: 'Gasp! I will not breathe a word.' },
    ],
    questions: [{ ask: 'Where can the one who did it be found?', answer: 'culpritHaunt' }],
  },
];
