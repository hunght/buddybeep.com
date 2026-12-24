# BuddyBeep verification

BuddyBeep checks changes across its chat interfaces and provider integrations. Each result states what was actually tested.

## Language

**Dedicated test account**  
A provider account reserved for verification, separate from personal chats and usage.
_Avoid_ Personal profile, test tab

**Live provider check**  
A check that sends prompts through BuddyBeep to a real provider using a **Dedicated test account** and verifies the replies inside BuddyBeep.
_Avoid_ Website check, simulated chat

**Fully verified build**  
A specific version of BuddyBeep for which all required checks passed, including any required **Live provider checks**.
_Avoid_ Build succeeded, looks good

**Daily prompt budget**  
The maximum number of automated test prompts a provider may receive across all verification runs in a day.
_Avoid_ Subscription limit, account quota
